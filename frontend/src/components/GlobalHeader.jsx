import React, { useState, useRef, useEffect } from 'react';
import { Search, Plus, Wifi, WifiOff, X, ShoppingCart, Tag, Cpu } from 'lucide-react';
import { formatINR } from '../lib/utils.js';

export default function GlobalHeader({ onAdd }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const searchRef = useRef(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setResults(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const doSearch = async (queryText) => {
    const term = queryText !== undefined ? queryText : q;
    if (!term.trim()) {
      setResults(null);
      return;
    }
    try {
      const { db } = await import('../lib/db.js');
      const res = await db.searchByCode(term.trim());
      setResults(res);
    } catch (err) {
      console.error(err);
    }
  };

  const handleQuickAdd = (type, id) => {
    window.dispatchEvent(new CustomEvent('add-to-cart', { detail: { type, id } }));
    setResults(null);
    setQ('');
  };

  const totalHits = (results?.clothing?.length || 0) + (results?.electronics?.length || 0);

  return (
    <header className="sticky top-0 z-30 border-b border-stone-300 bg-stone-100">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        
        {/* Left: Action & Offline Badge */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-orange-700 active:scale-97"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>New Item</span>
          </button>

          <div className={`hidden sm:inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
            isOnline
              ? 'border-stone-300 bg-stone-200/60 text-stone-800'
              : 'border-amber-400 bg-amber-100 text-amber-900'
          }`}>
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-stone-700" />
                <span>IndexedDB Sync Ready</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-700" />
                <span>Offline Execution</span>
              </>
            )}
          </div>
        </div>

        {/* Center: Search Bar */}
        <div ref={searchRef} className="relative flex-1 max-w-md">
          <div className="flex items-center rounded-lg border border-stone-300 bg-white px-3 py-1.5 focus-within:border-orange-600 focus-within:ring-1 focus-within:ring-orange-600">
            <Search className="h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                doSearch(e.target.value);
              }}
              onKeyDown={(e) => e.key === 'Enter' && doSearch()}
              placeholder="Search code or serial... (F2)"
              className="w-full bg-transparent px-2 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none"
            />
            {q && (
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  setResults(null);
                }}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <kbd className="hidden md:inline-flex items-center rounded border border-stone-300 bg-stone-100 px-1.5 py-0.5 text-[10px] font-mono text-stone-600">
              F2
            </kbd>
          </div>

          {/* Results Dropdown */}
          {results && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-stone-300 bg-white p-2 shadow-xl">
              <div className="flex items-center justify-between border-b border-stone-200 px-3 py-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                  Matches ({totalHits})
                </span>
                <button
                  type="button"
                  onClick={() => setResults(null)}
                  className="text-stone-400 hover:text-stone-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-1 p-1">
                {totalHits === 0 ? (
                  <div className="p-3 text-center text-xs text-stone-500">
                    No items matching "{q}"
                  </div>
                ) : (
                  <>
                    {results.clothing?.map((item) => (
                      <div
                        key={`c-${item.id}`}
                        className="flex items-center justify-between rounded-lg p-2 hover:bg-stone-100"
                      >
                        <div className="flex items-center gap-2">
                          <Tag className="h-4 w-4 text-orange-600" />
                          <div>
                            <p className="text-xs font-bold text-stone-900">{item.articleCode || item.quickLookupCode}</p>
                            <p className="text-[10px] text-stone-500">{item.category} · Stock: {item.stockCount}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-stone-900">
                            {formatINR(item.retailPriceInPaise)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickAdd('clothing', item.id)}
                            disabled={item.stockCount <= 0}
                            className="inline-flex items-center gap-1 rounded bg-orange-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-orange-700 disabled:opacity-40"
                          >
                            <ShoppingCart className="h-3 w-3" />
                            <span>Add</span>
                          </button>
                        </div>
                      </div>
                    ))}

                    {results.electronics?.map((item) => (
                      <div
                        key={`e-${item.id}`}
                        className="flex items-center justify-between rounded-lg p-2 hover:bg-stone-100"
                      >
                        <div className="flex items-center gap-2">
                          <Cpu className="h-4 w-4 text-orange-600" />
                          <div>
                            <p className="text-xs font-bold text-stone-900">{item.serialNumber}</p>
                            <p className="text-[10px] text-stone-500">{item.modelName || item.deviceCategory}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-stone-900">
                            {formatINR(item.costPriceInPaise)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickAdd('electronics', item.id)}
                            disabled={!!item.soldTo || item.salePriceInPaise != null}
                            className="inline-flex items-center gap-1 rounded bg-orange-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-orange-700 disabled:opacity-40"
                          >
                            <ShoppingCart className="h-3 w-3" />
                            <span>Add</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
