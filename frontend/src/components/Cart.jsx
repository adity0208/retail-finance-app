import React, { useState, useEffect, useRef, useCallback, useContext } from 'react';
import { ShoppingBag, Trash2, AlertTriangle, Scan, Phone, CreditCard, Minus, Plus } from 'lucide-react';
import { ToastContext } from '../App.jsx';
import { formatINR } from '../lib/utils.js';

export default function Cart() {
  const [items, setItems] = useState([]);
  const [code, setCode] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const showToast = useContext(ToastContext);
  const isAddingRef = useRef(false);

  const addToCart = useCallback(
    (newItem) => {
      setItems((prev) => {
        const existing = prev.find(
          (i) => i.type === newItem.type && i.id === newItem.id
        );

        if (existing) {
          const maxQty = existing.stockCount || 1;
          const nextQty = (existing.qty || 0) + 1;
          if (nextQty > maxQty) {
            queueMicrotask(() =>
              showToast(`Max stock reached for ${existing.label}`, 'warn')
            );
            return prev;
          }
          return prev.map((i) =>
            i.type === newItem.type && i.id === newItem.id
              ? { ...i, qty: nextQty }
              : i
          );
        }

        if (newItem.type === 'clothing' && (newItem.stockCount || 0) <= 0) {
          queueMicrotask(() =>
            showToast(`${newItem.label} is out of stock`, 'warn')
          );
          return prev;
        }

        return [...prev, { ...newItem, qty: 1, _marginWarning: false }];
      });
    },
    [showToast]
  );

  useEffect(() => {
    const handler = async (e) => {
      if (isAddingRef.current) return;
      isAddingRef.current = true;

      try {
        const it = e.detail;
        if (!it) return;
        const { db } = await import('../lib/db.js');

        if (it.type === 'clothing') {
          const rec = await db.getClothingById(it.id);
          if (!rec) { showToast('Item not found in catalog', 'error'); return; }
          addToCart({
            type: 'clothing',
            id: rec.id,
            label: rec.articleCode || rec.quickLookupCode,
            photoData: rec.photoData || null,
            costPriceInPaise: rec.costPriceInPaise,
            sellingPriceInPaise: rec.retailPriceInPaise,
            stockCount: rec.stockCount || 0,
          });
        } else if (it.type === 'electronics') {
          const rec = await db.getElectronicsById(it.id);
          if (!rec) { showToast('Item not found in catalog', 'error'); return; }
          if (rec.soldTo || rec.salePriceInPaise != null) {
            showToast('This electronics item is already sold', 'warn');
            return;
          }
          addToCart({
            type: 'electronics',
            id: rec.id,
            label: rec.serialNumber || rec.quickLookupCode,
            photoData: rec.photoData || null,
            costPriceInPaise: rec.costPriceInPaise,
            sellingPriceInPaise: rec.salePriceInPaise || 0,
            stockCount: 1,
          });
        }
      } catch (err) {
        showToast(err.message || 'Failed to add item', 'error');
      } finally {
        setTimeout(() => { isAddingRef.current = false; }, 80);
      }
    };

    window.addEventListener('add-to-cart', handler);
    return () => window.removeEventListener('add-to-cart', handler);
  }, [addToCart, showToast]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        document.getElementById('pos-barcode-input')?.focus();
      }

      if (e.key === 'Escape' && items.length > 0) {
        if (window.confirm('Clear all items from active register?')) {
          setItems([]);
          showToast('Cart cleared', 'info');
        }
      }

      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        checkout();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, showToast]);

  const addByCode = async () => {
    const q = code.trim();
    if (!q) return;
    if (isAddingRef.current) return;
    isAddingRef.current = true;

    try {
      const { db } = await import('../lib/db.js');
      const results = await db.searchByCode(q);

      if (results.clothing && results.clothing.length > 0) {
        const c = results.clothing[0];
        addToCart({
          type: 'clothing',
          id: c.id,
          label: c.articleCode || c.quickLookupCode,
          photoData: c.photoData || null,
          costPriceInPaise: c.costPriceInPaise,
          sellingPriceInPaise: c.retailPriceInPaise,
          stockCount: c.stockCount || 0,
        });
        setCode('');
      } else if (results.electronics && results.electronics.length > 0) {
        const c = results.electronics[0];
        if (c.soldTo || c.salePriceInPaise != null) {
          showToast('This electronics item is already sold', 'warn');
          setCode('');
          return;
        }
        addToCart({
          type: 'electronics',
          id: c.id,
          label: c.serialNumber || c.quickLookupCode,
          photoData: c.photoData || null,
          costPriceInPaise: c.costPriceInPaise,
          sellingPriceInPaise: c.salePriceInPaise || 0,
          stockCount: 1,
        });
        setCode('');
      } else {
        showToast(`No item found for code: "${q}"`, 'warn');
      }
    } catch (err) {
      showToast(err.message || 'Lookup failed', 'error');
    } finally {
      setTimeout(() => { isAddingRef.current = false; }, 80);
    }
  };

  const updatePrice = (index, value) => {
    const raw = parseFloat(value || '0');
    const paise = Math.max(0, Math.round((isNaN(raw) ? 0 : raw) * 100));

    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== index) return it;
        const isMarginWarning = paise > 0 && paise < (it.costPriceInPaise || 0);
        return { ...it, sellingPriceInPaise: paise, _marginWarning: isMarginWarning };
      })
    );
  };

  const updateQty = (index, qty) => {
    const q = Math.max(1, Number(qty) || 1);
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== index) return it;
        const maxQty = it.stockCount || 1;
        if (q > maxQty) {
          showToast(`Only ${maxQty} in stock for ${it.label}`, 'warn');
          return { ...it, qty: maxQty };
        }
        return { ...it, qty: q };
      })
    );
  };

  const incrementQty = (index) => {
    const it = items[index];
    if (it) updateQty(index, (it.qty || 1) + 1);
  };

  const decrementQty = (index) => {
    const it = items[index];
    if (it && it.qty > 1) updateQty(index, it.qty - 1);
  };

  const removeItem = (index) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const checkout = async () => {
    if (items.length === 0) { showToast('Cart is empty', 'warn'); return; }
    if (isProcessing) return;
    setIsProcessing(true);

    try {
      const { db } = await import('../lib/db.js');
      const txn = await db.atomicCheckout({
        items: items.map((it) => ({
          type: it.type,
          id: it.id,
          qty: it.qty || 1,
          sellingPriceInPaise: it.sellingPriceInPaise,
        })),
        customerPhone: customerPhone.trim() || 'walk-in',
      });

      showToast(`✓ Sale Complete — Ref: ${txn.id}`, 'success');
      setItems([]);
      setCustomerPhone('');
      window.dispatchEvent(new CustomEvent('inventory-updated'));
    } catch (err) {
      showToast(err.message || 'Checkout failed', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const totalPaise = items.reduce(
    (s, it) => s + (it.sellingPriceInPaise || 0) * (it.qty || 1),
    0
  );
  const totalItemsCount = items.reduce((s, it) => s + (it.qty || 1), 0);
  const hasMarginWarning = items.some((it) => it._marginWarning);

  return (
    <div className="flex flex-col h-full justify-between space-y-4">
      
      <div className="space-y-3">
        
        {/* Barcode Scanner Gun Input */}
        <div className="rounded-lg border border-stone-300 bg-white p-2">
          <div className="flex items-center gap-2">
            <Scan className="h-4 w-4 shrink-0 text-orange-600" />
            <input
              id="pos-barcode-input"
              type="text"
              placeholder="Barcode / SKU Code... (F2)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addByCode()}
              className="w-full bg-transparent font-mono-numbers text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={addByCode}
              className="shrink-0 rounded bg-orange-600 px-3 py-1 text-xs font-bold text-white hover:bg-orange-700"
            >
              Add
            </button>
          </div>
        </div>

        {/* Customer Phone Input */}
        <div className="flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 focus-within:border-orange-600 focus-within:ring-1 focus-within:ring-orange-600">
          <Phone className="h-4 w-4 shrink-0 text-stone-400" />
          <input
            type="text"
            placeholder="Customer Phone (Optional)"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            className="w-full bg-transparent text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none"
          />
        </div>

        {/* Cart Item List */}
        <div className="max-h-[360px] overflow-y-auto space-y-2 pr-0.5">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-stone-300 bg-stone-50 p-8 text-center">
              <ShoppingBag className="h-6 w-6 text-stone-400 mb-1" />
              <p className="text-xs font-bold text-stone-700">Register Cart Empty</p>
              <p className="text-[10px] text-stone-500 mt-0.5">Scan SKU or click catalog item to add.</p>
            </div>
          ) : (
            items.map((it, idx) => (
              <div
                key={`${it.type}-${it.id}-${idx}`}
                className={`rounded-lg border p-2.5 bg-white transition ${
                  it._marginWarning ? 'border-rose-600 bg-rose-50' : 'border-stone-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded border border-stone-200 bg-stone-50">
                      {it.photoData ? (
                        <img src={it.photoData} alt={it.label} className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-[9px] font-bold text-stone-500 uppercase">{it.type.slice(0, 3)}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-mono-numbers text-xs font-bold text-stone-900">{it.label}</p>
                      <p className="text-[10px] text-stone-500 truncate">
                        Cost: {formatINR(it.costPriceInPaise)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="text-stone-400 hover:text-rose-600 transition p-1"
                    title="Remove item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-stone-200 pt-2">
                  <div className="flex-1">
                    <div className="relative flex items-center">
                      <span className="absolute left-2 text-xs font-bold text-stone-500">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={((it.sellingPriceInPaise || 0) / 100).toFixed(2)}
                        onChange={(e) => updatePrice(idx, e.target.value)}
                        className={`w-full rounded border pl-5 pr-2 py-1 font-mono-numbers text-xs text-stone-900 outline-none ${
                          it._marginWarning
                            ? 'border-rose-600 bg-rose-100 font-bold text-rose-900'
                            : 'border-stone-300 bg-stone-50 focus:border-orange-600'
                        }`}
                      />
                    </div>
                  </div>

                  {it.type === 'clothing' ? (
                    <div className="flex items-center gap-1 rounded border border-stone-300 bg-stone-50 p-0.5">
                      <button
                        type="button"
                        onClick={() => decrementQty(idx)}
                        disabled={it.qty <= 1}
                        className="flex h-5 w-5 items-center justify-center text-stone-600 hover:bg-stone-200 disabled:opacity-30"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-mono-numbers text-xs font-bold text-stone-900">
                        {it.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => incrementQty(idx)}
                        disabled={it.qty >= (it.stockCount || 1)}
                        className="flex h-5 w-5 items-center justify-center text-stone-600 hover:bg-stone-200 disabled:opacity-30"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <span className="rounded border border-stone-300 bg-stone-50 px-2 py-1 font-mono-numbers text-[10px] font-bold text-stone-700">
                      Qty: 1
                    </span>
                  )}
                </div>

                {it._marginWarning && (
                  <div className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-rose-700">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    <span>Price below cost — Checkout blocked</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Charge Checkout Area */}
      <div className="rounded-xl border border-stone-300 bg-white p-3.5 space-y-3">
        {hasMarginWarning && (
          <div className="flex items-center gap-2 rounded bg-rose-50 border border-rose-300 p-2 text-xs font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" />
            <span>Margin Guard: Fix below-cost prices.</span>
          </div>
        )}

        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-stone-600">
            <span>Items Count</span>
            <span className="font-mono-numbers font-bold text-stone-900">{totalItemsCount} units</span>
          </div>
          <div className="flex justify-between border-t border-stone-200 pt-1.5">
            <span className="font-bold text-stone-900">Total Payable</span>
            <span className="font-mono-numbers text-xl font-bold text-orange-600">
              {formatINR(totalPaise)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={checkout}
          disabled={isProcessing || items.length === 0 || hasMarginWarning}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-orange-600 py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-orange-700 active:scale-98 disabled:bg-stone-200 disabled:text-stone-400"
        >
          {isProcessing ? (
            <span>Processing Order...</span>
          ) : (
            <>
              <CreditCard className="h-4 w-4" />
              <span>Charge {formatINR(totalPaise)}</span>
              <kbd className="ml-1 hidden sm:inline-flex items-center rounded bg-orange-800 px-1 py-0.5 text-[9px] font-mono text-orange-100">
                Ctrl + ↵
              </kbd>
            </>
          )}
        </button>
      </div>

    </div>
  );
}
