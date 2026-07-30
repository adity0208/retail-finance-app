import { openDB } from 'idb';

const DB_NAME = 'retail-ledger-db';
// Bump version to 2 to trigger upgrade() for the new 'outbox' store
const DB_VERSION = 2;

const dbPromise = openDB(DB_NAME, DB_VERSION, {
  upgrade(db, oldVersion) {
    // ── v1 stores (create if missing from a fresh install) ──
    if (!db.objectStoreNames.contains('electronics')) {
      const store = db.createObjectStore('electronics', { keyPath: 'id' });
      store.createIndex('serialNumber', 'serialNumber', { unique: true });
      store.createIndex('quickLookupCode', 'quickLookupCode', { unique: false });
      store.createIndex('soldTo', 'soldTo');
    }

    if (!db.objectStoreNames.contains('clothing')) {
      const store = db.createObjectStore('clothing', { keyPath: 'id' });
      store.createIndex('articleCode', 'articleCode', { unique: true });
      store.createIndex('quickLookupCode', 'quickLookupCode', { unique: false });
      store.createIndex('category', 'category');
    }

    if (!db.objectStoreNames.contains('expenses')) {
      db.createObjectStore('expenses', { keyPath: 'id' });
    }

    if (!db.objectStoreNames.contains('transactions')) {
      db.createObjectStore('transactions', { keyPath: 'id' });
    }

    // ── v2: outbox store for offline sync readiness ──
    if (oldVersion < 2 && !db.objectStoreNames.contains('outbox')) {
      const outbox = db.createObjectStore('outbox', { keyPath: 'id' });
      // Index on 'status' so we can efficiently drain pending events
      outbox.createIndex('status', 'status');
    }
  },
});

function genId(prefix = '') {
  return prefix + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

export const db = {
  // ───────────────────────────────────────────────────────────────────────────
  // CATALOG WRITES
  // ───────────────────────────────────────────────────────────────────────────

  async addElectronics(payload) {
    const d = await dbPromise;
    const item = {
      id: genId('e-'),
      serialNumber: payload.serialNumber,
      modelName: payload.modelName,
      deviceCategory: payload.deviceCategory || 'Cooler',
      purchaseDate: payload.purchaseDate || new Date().toISOString(),
      costPriceInPaise: payload.costPriceInPaise != null ? payload.costPriceInPaise : 0,
      soldTo: null,
      salePriceInPaise: null,
      photoData: payload.photoData || null,
      warrantyPeriodInMonths: payload.warrantyPeriodInMonths || 0,
      warrantyExpiryDate: null,
      quickLookupCode:
        payload.quickLookupCode ||
        payload.articleCode ||
        payload.serialNumber ||
        genId('Q-'),
    };
    await d.add('electronics', item);
    return item;
  },

  async addClothing(payload) {
    const d = await dbPromise;
    const item = {
      id: genId('c-'),
      photoData: payload.photoData || null,
      gender: payload.gender,
      size: payload.size,
      costPriceInPaise: payload.costPriceInPaise,
      retailPriceInPaise: payload.retailPriceInPaise,
      articleCode: payload.articleCode || genId('A-'),
      quickLookupCode: payload.quickLookupCode || payload.articleCode || genId('Q-'),
      stockCount: payload.stockCount != null ? payload.stockCount : 0,
      category: payload.category || 'Shirts',
      createdAt: new Date().toISOString(),
    };
    await d.add('clothing', item);
    return item;
  },

  // ───────────────────────────────────────────────────────────────────────────
  // P0 FIX — searchByCode: O(log n) index cursor, eliminates getAll() scans
  // ───────────────────────────────────────────────────────────────────────────

  async searchByCode(code) {
    const d = await dbPromise;
    const q = String(code).trim();
    const results = { clothing: [], electronics: [] };

    // ── Clothing: use IDB indexes — no full table scan ──
    {
      const tx = d.transaction('clothing', 'readonly');

      // quickLookupCode index: getAll(q) = O(log n) B-tree keyed lookup
      try {
        const byQuick = await tx.store.index('quickLookupCode').getAll(q);
        results.clothing.push(...byQuick);
      } catch (_) {}

      // articleCode index (unique): get(q) = single O(log n) lookup
      try {
        const byArticle = await tx.store.index('articleCode').get(q);
        if (byArticle && !results.clothing.find((r) => r.id === byArticle.id)) {
          results.clothing.push(byArticle);
        }
      } catch (_) {}

      await tx.done;
    }

    // ── Electronics: use serialNumber and quickLookupCode indexes ──
    {
      const tx = d.transaction('electronics', 'readonly');

      try {
        const bySerial = await tx.store.index('serialNumber').get(q);
        if (bySerial) results.electronics.push(bySerial);
      } catch (_) {}

      try {
        const byQuick = await tx.store.index('quickLookupCode').getAll(q);
        for (const el of byQuick) {
          if (!results.electronics.find((r) => r.id === el.id)) {
            results.electronics.push(el);
          }
        }
      } catch (_) {}

      await tx.done;
    }

    return results;
  },

  // ───────────────────────────────────────────────────────────────────────────
  // POINT READS & SIMPLE WRITES
  // ───────────────────────────────────────────────────────────────────────────

  async getClothingById(id) {
    const d = await dbPromise;
    return d.get('clothing', id);
  },
  async getElectronicsById(id) {
    const d = await dbPromise;
    return d.get('electronics', id);
  },
  async updateClothing(item) {
    const d = await dbPromise;
    await d.put('clothing', item);
    return item;
  },
  async updateElectronics(item) {
    const d = await dbPromise;
    await d.put('electronics', item);
    return item;
  },
  async addTransaction(txn) {
    const d = await dbPromise;
    const rec = { id: genId('t-'), ...txn };
    await d.add('transactions', rec);
    return rec;
  },
  async addExpense(exp) {
    const d = await dbPromise;
    const rec = { id: genId('x-'), ...exp };
    await d.add('expenses', rec);
    return rec;
  },

  // ───────────────────────────────────────────────────────────────────────────
  // P0 FIX — atomicCheckout: single IDB readwrite tx, commit-or-abort
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Atomically:
   *   1. Validates price guard (selling >= cost) for every item inside the tx
   *   2. Validates stock guard (stockCount >= qty) for clothing inside the tx
   *   3. Decrements clothing stockCount OR marks electronics as sold
   *   4. Writes ONE transaction record to 'transactions'
   *   5. Enqueues ONE outbox event for future server sync
   *
   * All mutations share a SINGLE IDB 'readwrite' transaction.
   * If ANY step throws, tx.abort() fires → zero partial writes, data stays clean.
   *
   * @param {{ items: Array<{type, id, qty, sellingPriceInPaise}>, customerPhone?: string }} opts
   * @returns {Promise<object>} The committed transaction record
   */
  async atomicCheckout({ items, customerPhone = 'walk-in' }) {
    const d = await dbPromise;

    // Open ONE readwrite transaction spanning all three stores
    const tx = d.transaction(['clothing', 'electronics', 'transactions'], 'readwrite');
    const soldItems = [];

    try {
      for (const it of items) {
        if (it.type === 'clothing') {
          const rec = await tx.objectStore('clothing').get(it.id);
          if (!rec) throw new Error(`Item disappeared from catalog: ${it.id}`);

          // ── Price guard (integer paise — exact comparison, no floats) ──
          if (it.sellingPriceInPaise < rec.costPriceInPaise) {
            throw new Error(
              `Margin violation: selling ₹${(it.sellingPriceInPaise / 100).toFixed(2)} < cost ₹${(rec.costPriceInPaise / 100).toFixed(2)} for ${rec.articleCode}`
            );
          }

          // ── Stock guard ──
          const qty = it.qty || 1;
          if (rec.stockCount < qty) {
            throw new Error(
              `Insufficient stock for ${rec.articleCode}: ${rec.stockCount} available, ${qty} requested`
            );
          }

          // ── Mutation — integer arithmetic only ──
          rec.stockCount = rec.stockCount - qty;
          await tx.objectStore('clothing').put(rec);

          soldItems.push({
            type: 'clothing',
            itemId: rec.id,
            articleCode: rec.articleCode,
            qty,
            sellingPriceInPaise: it.sellingPriceInPaise,
            costPriceInPaise: rec.costPriceInPaise,
          });
        } else if (it.type === 'electronics') {
          const rec = await tx.objectStore('electronics').get(it.id);
          if (!rec) throw new Error(`Item disappeared from catalog: ${it.id}`);

          if (rec.soldTo || rec.salePriceInPaise != null) {
            throw new Error(`Already sold: ${rec.serialNumber}`);
          }
          if (it.sellingPriceInPaise < rec.costPriceInPaise) {
            throw new Error(
              `Margin violation for ${rec.serialNumber}: selling ₹${(it.sellingPriceInPaise / 100).toFixed(2)} < cost ₹${(rec.costPriceInPaise / 100).toFixed(2)}`
            );
          }

          rec.soldTo = customerPhone;
          rec.salePriceInPaise = it.sellingPriceInPaise;
          const months = rec.warrantyPeriodInMonths || 0;
          rec.warrantyExpiryDate =
            months > 0
              ? new Date(Date.now() + months * 30 * 24 * 60 * 60 * 1000).toISOString()
              : null;
          await tx.objectStore('electronics').put(rec);

          soldItems.push({
            type: 'electronics',
            itemId: rec.id,
            serialNumber: rec.serialNumber,
            sellingPriceInPaise: it.sellingPriceInPaise,
            costPriceInPaise: rec.costPriceInPaise,
          });
        }
      }

      // ── Single transaction record written inside the same IDB tx ──
      const txRecord = {
        id: genId('t-'),
        items: soldItems,
        // Integer sum — no floating point accumulation
        amountInPaise: soldItems.reduce(
          (s, i) => s + i.sellingPriceInPaise * (i.qty || 1),
          0
        ),
        type: 'income',
        department: 'POS',
        paymentMethod: 'Cash',
        customerPhone,
        date: new Date().toISOString(),
      };
      await tx.objectStore('transactions').add(txRecord);

      // Commit — all stores commit atomically at this await
      await tx.done;

      // ── Outbox enqueue (separate tx, non-critical — best effort) ──
      try {
        await this.enqueueOutbox({ type: 'SALE_COMPLETE', payload: txRecord });
      } catch (_) {
        // Never let outbox failure roll back a successful sale
      }

      return txRecord;
    } catch (err) {
      // Explicit abort: ensures IDB rolls back all mutations in this tx
      try { tx.abort(); } catch (_) {}
      throw err;
    }
  },

  // ───────────────────────────────────────────────────────────────────────────
  // P2 — Outbox: offline-sync event queue
  // ───────────────────────────────────────────────────────────────────────────

  async enqueueOutbox(event) {
    const d = await dbPromise;
    const rec = {
      id: genId('ob-'),
      ...event,
      status: 'pending',
      createdAt: new Date().toISOString(),
      retryCount: 0,
    };
    await d.add('outbox', rec);
    return rec;
  },

  async getPendingOutbox() {
    const d = await dbPromise;
    return d.getAllFromIndex('outbox', 'status', 'pending');
  },

  async markOutboxSynced(id) {
    const d = await dbPromise;
    const rec = await d.get('outbox', id);
    if (rec) {
      await d.put('outbox', { ...rec, status: 'synced', syncedAt: new Date().toISOString() });
    }
  },

  // ───────────────────────────────────────────────────────────────────────────
  // DASHBOARD AGGREGATIONS
  // ───────────────────────────────────────────────────────────────────────────

  async listLowStockCategories(threshold = 3) {
    const d = await dbPromise;
    const all = await d.getAll('clothing');
    const map = {};
    for (const it of all) {
      const cat = it.category || 'Uncategorized';
      map[cat] = (map[cat] || 0) + (it.stockCount || 0);
    }
    const below = [];
    for (const k of Object.keys(map)) {
      if (map[k] < threshold) below.push({ category: k, count: map[k] });
    }
    return below;
  },

  async getTotals() {
    const d = await dbPromise;
    const txns = await d.getAll('transactions');
    const exps = await d.getAll('expenses');
    let grossSales = 0;
    let costSum = 0;
    for (const t of txns) {
      if (t.items && Array.isArray(t.items)) {
        for (const it of t.items) {
          grossSales += it.sellingPriceInPaise * (it.qty || 1);
          costSum += (it.costPriceInPaise || 0) * (it.qty || 1);
        }
      } else if (t.amountInPaise) {
        grossSales += t.amountInPaise;
      }
    }
    let expenses = 0;
    for (const e of exps) expenses += e.amountInPaise || 0;
    const netMargin = grossSales - costSum;
    const netProfit = netMargin - expenses;
    return {
      grossSales,
      costSum,
      netMargin,
      expenses,
      netProfit,
      txnsCount: txns.length,
      expCount: exps.length,
    };
  },

  async getTransactions() {
    const d = await dbPromise;
    return d.getAll('transactions');
  },
  async getExpenses() {
    const d = await dbPromise;
    return d.getAll('expenses');
  },
  async getAllClothing() {
    const d = await dbPromise;
    return d.getAll('clothing');
  },
  async getAllElectronics() {
    const d = await dbPromise;
    return d.getAll('electronics');
  },
  async getClothingByCategory() {
    const d = await dbPromise;
    const all = await d.getAll('clothing');
    const map = {};
    for (const it of all) {
      const c = it.category || 'Uncategorized';
      map[c] = (map[c] || 0) + (it.stockCount || 0);
    }
    return map;
  },
};
