import React, { useEffect, useState } from 'react';
import { Tag, Cpu, Plus, CheckCircle, AlertTriangle, Layers, Search } from 'lucide-react';
import { formatINR } from '../lib/utils.js';

export default function Catalog() {
  const [items, setItems] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('all');

  const loadCatalog = async () => {
    const { db } = await import('../lib/db.js');
    const cloth = await db.getAllClothing();
    const elec = await db.getAllElectronics();
    const merged = [
      ...cloth.map((c) => ({ ...c, __type: 'clothing' })),
      ...elec.map((e) => ({ ...e, __type: 'electronics' })),
    ];
    setItems(merged);
  };

  useEffect(() => {
    loadCatalog();
    const refresh = () => loadCatalog();
    window.addEventListener('inventory-updated', refresh);
    return () => window.removeEventListener('inventory-updated', refresh);
  }, []);

  const addToCart = (it) => {
    window.dispatchEvent(new CustomEvent('add-to-cart', { detail: { type: it.__type, id: it.id } }));
  };

  const filteredItems = items.filter((it) => {
    if (activeTab === 'clothing' && it.__type !== 'clothing') return false;
    if (activeTab === 'electronics' && it.__type !== 'electronics') return false;

    const isOut =
      it.__type === 'clothing'
        ? (it.stockCount || 0) <= 0
        : !!it.soldTo || it.salePriceInPaise != null;

    if (stockFilter === 'instock' && isOut) return false;
    if (stockFilter === 'outOfStock' && !isOut) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const code = (it.articleCode || it.serialNumber || it.quickLookupCode || '').toLowerCase();
      const cat = (it.category || it.deviceCategory || '').toLowerCase();
      const model = (it.modelName || '').toLowerCase();
      return code.includes(q) || cat.includes(q) || model.includes(q);
    }

    return true;
  });

  return (
    <div className="space-y-4">
      
      {/* Controls Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-stone-200 pb-3">
        
        {/* Type Tabs */}
        <div className="flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-100 p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`rounded-md px-3 py-1.5 font-bold transition ${
              activeTab === 'all'
                ? 'bg-orange-600 text-white'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('clothing')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-bold transition ${
              activeTab === 'clothing'
                ? 'bg-orange-600 text-white'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            Clothing
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('electronics')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-bold transition ${
              activeTab === 'electronics'
                ? 'bg-orange-600 text-white'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            Electronics
          </button>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-44">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter list..."
              className="w-full rounded-lg border border-stone-300 bg-white pl-8 pr-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-orange-600 focus:ring-1 focus:ring-orange-600 focus:outline-none"
            />
          </div>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 focus:border-orange-600 focus:outline-none"
          >
            <option value="all">All Availability</option>
            <option value="instock">In Stock Only</option>
            <option value="outOfStock">Sold / Out of Stock</option>
          </select>
        </div>
      </div>

      {/* Grid Display */}
      {filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50 py-16 text-center">
          <Layers className="h-8 w-8 text-stone-400 mb-2" />
          <p className="text-xs font-semibold text-stone-600">No items match your filter criteria.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((it) => {
            const isClothing = it.__type === 'clothing';
            const isSoldOut = isClothing
              ? (it.stockCount || 0) <= 0
              : !!it.soldTo || it.salePriceInPaise != null;

            const displayCode = isClothing
              ? it.articleCode || it.quickLookupCode || 'NO-CODE'
              : it.serialNumber || it.modelName || 'NO-SERIAL';

            const pricePaise = isClothing
              ? it.retailPriceInPaise
              : it.costPriceInPaise;

            return (
              <div
                key={`${it.__type}-${it.id}`}
                className={`relative flex flex-col justify-between rounded-xl border bg-white p-3.5 transition ${
                  isSoldOut
                    ? 'border-stone-200 bg-stone-100 opacity-60'
                    : 'border-stone-300 hover:border-orange-600'
                }`}
              >
                <div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-stone-200 bg-stone-50">
                      {it.photoData ? (
                        <img
                          src={it.photoData}
                          alt={displayCode}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="text-stone-400">
                          {isClothing ? <Tag className="h-5 w-5" /> : <Cpu className="h-5 w-5" />}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-stone-700">
                        {isClothing ? 'Clothing' : 'Electronics'}
                      </span>
                      <h4 className="mt-1 font-mono-numbers text-xs font-bold text-stone-900 truncate">
                        {displayCode}
                      </h4>
                      <p className="text-[11px] text-stone-500 truncate">
                        {isClothing ? it.category : it.modelName || 'Device'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-stone-200 pt-2.5">
                  <div>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                      isSoldOut ? 'text-rose-700' : 'text-stone-700'
                    }`}>
                      {isSoldOut ? (
                        <>
                          <AlertTriangle className="h-3 w-3" />
                          <span>Out of Stock</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle className="h-3 w-3 text-stone-600" />
                          <span>{isClothing ? `${it.stockCount} in stock` : 'Available'}</span>
                        </>
                      )}
                    </span>
                    <div className="font-mono-numbers text-sm font-bold text-stone-900 mt-0.5">
                      {formatINR(pricePaise)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => addToCart(it)}
                    disabled={isSoldOut}
                    className="inline-flex items-center gap-1 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-orange-700 disabled:bg-stone-200 disabled:text-stone-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
