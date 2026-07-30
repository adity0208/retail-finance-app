import React, { useEffect, useState } from 'react';
import { DollarSign, TrendingUp, TrendingDown, AlertTriangle, Package, BarChart3 } from 'lucide-react';
import { formatINR } from '../lib/utils.js';

export default function Dashboard() {
  const [lowStock, setLowStock] = useState([]);
  const [totals, setTotals] = useState(null);
  const [categoryMap, setCategoryMap] = useState({});

  useEffect(() => {
    const load = async () => {
      const { db } = await import('../lib/db.js');
      setLowStock(await db.listLowStockCategories(3));
      setTotals(await db.getTotals());
      setCategoryMap(await db.getClothingByCategory());
    };
    load();

    const refresh = () => load();
    window.addEventListener('inventory-updated', refresh);
    return () => window.removeEventListener('inventory-updated', refresh);
  }, []);

  const BarChart = ({ grossSales = 0, expenses = 0 }) => {
    const max = Math.max(grossSales, expenses, 1);
    const gH = Math.round((grossSales / max) * 100);
    const eH = Math.round((expenses / max) * 100);

    return (
      <div className="relative mt-4 h-48 w-full rounded-xl border border-stone-300 bg-stone-50 p-4">
        <div className="flex h-full items-end justify-around gap-8 px-8 pb-6">
          {/* Revenue Bar */}
          <div className="flex flex-col items-center gap-2 flex-1 max-w-[80px]">
            <div className="text-[11px] font-mono font-bold text-orange-600">
              {formatINR(grossSales * 100)}
            </div>
            <div
              style={{ height: `${Math.max(gH, 12)}%` }}
              className="w-full rounded-t bg-orange-600 transition-all duration-300"
            />
            <span className="text-xs font-bold text-stone-700">Gross Sales</span>
          </div>

          {/* Expenses Bar */}
          <div className="flex flex-col items-center gap-2 flex-1 max-w-[80px]">
            <div className="text-[11px] font-mono font-bold text-stone-700">
              {formatINR(expenses * 100)}
            </div>
            <div
              style={{ height: `${Math.max(eH, 12)}%` }}
              className="w-full rounded-t bg-stone-400 transition-all duration-300"
            />
            <span className="text-xs font-bold text-stone-700">Expenses</span>
          </div>
        </div>
      </div>
    );
  };

  const netProfitPaise = totals ? totals.netProfit : 0;
  const isProfitable = netProfitPaise >= 0;

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-stone-300 pb-3">
        <div>
          <h2 className="text-lg font-bold text-stone-900">Financial Performance Ledger</h2>
          <p className="text-xs text-stone-600">Real-time local totals calculated from IndexedDB</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded border border-orange-600/30 bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-700">
          <BarChart3 className="h-3.5 w-3.5 text-orange-600" />
          IndexedDB Ledger
        </span>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        
        <div className="rounded-xl border border-stone-300 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-600">Gross Sales</span>
            <DollarSign className="h-4 w-4 text-orange-600" />
          </div>
          <div className="mt-2 font-mono-numbers text-2xl font-bold text-stone-900">
            {formatINR(totals ? totals.grossSales : 0)}
          </div>
          <div className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-orange-700">
            <TrendingUp className="h-3 w-3" />
            <span>POS register turnover</span>
          </div>
        </div>

        <div className="rounded-xl border border-stone-300 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-600">Acquisition Cost</span>
            <TrendingDown className="h-4 w-4 text-stone-700" />
          </div>
          <div className="mt-2 font-mono-numbers text-2xl font-bold text-stone-900">
            {formatINR(totals ? totals.expenses : 0)}
          </div>
          <div className="mt-1.5 text-[11px] font-semibold text-stone-600">
            Total inventory cost base
          </div>
        </div>

        <div className={`rounded-xl border p-4 shadow-sm bg-white ${
          isProfitable ? 'border-stone-300' : 'border-rose-400 bg-rose-50'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-600">Net Profit</span>
            <span className="text-xs font-mono font-bold text-orange-600">NET</span>
          </div>
          <div className={`mt-2 font-mono-numbers text-2xl font-bold ${
            isProfitable ? 'text-stone-900' : 'text-rose-800'
          }`}>
            {formatINR(netProfitPaise)}
          </div>
          <div className="mt-1.5 text-[11px] font-semibold text-stone-600">
            Turnover minus cost base
          </div>
        </div>

      </div>

      {/* Chart */}
      <div className="rounded-xl border border-stone-300 bg-white p-5 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-stone-900">Revenue vs. Cost Base Comparison</h3>
          <p className="text-xs text-stone-600">Visual comparison of gross turnover vs cost base</p>
        </div>
        {totals ? (
          <BarChart grossSales={totals.grossSales / 100} expenses={totals.expenses / 100} />
        ) : (
          <div className="py-12 text-center text-xs text-stone-500">Loading ledger chart...</div>
        )}
      </div>

      {/* Breakdown Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        
        {/* Low Stock Alerts */}
        <div className="rounded-xl border border-stone-300 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              <h3 className="text-sm font-bold text-stone-900">Low Stock Threshold Alerts</h3>
            </div>
            <span className="text-xs text-stone-500">≤ 3 items</span>
          </div>

          {lowStock.length === 0 ? (
            <div className="mt-3 flex flex-col items-center justify-center rounded-lg border border-dashed border-stone-300 bg-stone-50 p-6 text-center">
              <Package className="h-6 w-6 text-stone-400 mb-1" />
              <p className="text-xs font-bold text-stone-700">All categories sufficiently stocked</p>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {lowStock.map((s) => (
                <div key={s.category} className="flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 p-2.5">
                  <div>
                    <p className="text-xs font-bold text-amber-950">{s.category}</p>
                    <p className="text-[11px] font-semibold text-amber-800 mt-0.5">{s.count} items remaining</p>
                  </div>
                  <span className="rounded bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-400">
                    Low Stock
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Clothing Stock Matrix */}
        <div className="rounded-xl border border-stone-300 bg-white p-4 shadow-sm">
          <div className="border-b border-stone-200 pb-2.5">
            <h3 className="text-sm font-bold text-stone-900">Clothing Inventory Breakdown</h3>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {Object.entries(categoryMap || {}).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-lg border border-stone-300 bg-stone-50 p-2.5">
                <span className="text-xs font-bold text-stone-800">{k}</span>
                <span className="rounded border border-stone-300 bg-white px-2 py-0.5 font-mono-numbers text-xs font-bold text-stone-900">
                  {v} units
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
