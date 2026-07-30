import React, { useState, createContext, useEffect } from 'react';
import GlobalHeader from './components/GlobalHeader.jsx';
import AddItemModal from './components/AddItemModal.jsx';
import Cart from './components/Cart.jsx';
import Dashboard from './components/Dashboard.jsx';
import Catalog from './components/Catalog.jsx';
import { ToastContainer } from './components/ToastContainer.jsx';
import { useToast } from './lib/useToast.js';
import { LayoutDashboard, ShoppingCart, PackagePlus, DollarSign, Database, ShieldCheck, Zap } from 'lucide-react';

export const ToastContext = createContext(() => {});

export default function App() {
  const [showAdd, setShowAdd] = useState(false);
  const [view, setView] = useState('pos');
  const { toasts, showToast } = useToast();
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  useEffect(() => {
    const checkOutbox = async () => {
      try {
        const { db } = await import('./lib/db.js');
        const pending = await db.getPendingOutbox();
        setPendingSyncCount(pending.length);
      } catch (err) {
        console.error(err);
      }
    };
    checkOutbox();
    window.addEventListener('inventory-updated', checkOutbox);
    return () => window.removeEventListener('inventory-updated', checkOutbox);
  }, []);

  const navBtn = (target, Icon, label) => (
    <button
      type="button"
      onClick={() => setView(target)}
      className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-bold transition ${
        view === target
          ? 'bg-orange-600 text-white'
          : 'text-stone-700 hover:bg-stone-200/70 hover:text-stone-900'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <Icon
          className={`h-4 w-4 ${
            view === target ? 'text-white' : 'text-stone-500'
          }`}
        />
        <span>{label}</span>
      </div>
    </button>
  );

  return (
    <ToastContext.Provider value={showToast}>
      <div className="min-h-screen bg-[#f7f6f2] text-stone-900 antialiased font-sans selection:bg-orange-600 selection:text-white">
        <div className="md:flex min-h-screen">
          
          {/* Flat Warm Off-White Sidebar */}
          <aside className="w-full md:w-60 md:fixed md:inset-y-0 bg-stone-100 border-b md:border-b-0 md:border-r border-stone-300 z-20 flex flex-col justify-between p-4">
            
            <div className="space-y-5">
              {/* Brand Logo Header */}
              <div className="flex items-center gap-2.5 px-1 py-1">
                <div className="flex h-8 w-8 items-center justify-center rounded bg-orange-600 text-white font-extrabold text-sm">
                  R
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    <h1 className="text-sm font-extrabold tracking-tight text-stone-900">RetailPOS</h1>
                    <span className="rounded bg-stone-200 px-1 py-0.2 text-[9px] font-mono font-bold text-stone-700 border border-stone-300">
                      v2.0
                    </span>
                  </div>
                  <p className="text-[10px] font-semibold text-stone-500">Offline PWA Engine</p>
                </div>
              </div>

              {/* Navigation */}
              <nav className="space-y-1" aria-label="Main Navigation">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  Register & Terminal
                </div>
                {navBtn('pos', ShoppingCart, 'Point of Sale')}
                {navBtn('dashboard', LayoutDashboard, 'Analytics Ledger')}

                <div className="h-px bg-stone-300 my-3" />

                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  Inventory Management
                </div>
                
                <button
                  type="button"
                  onClick={() => setShowAdd(true)}
                  className="flex w-full items-center gap-2.5 rounded-lg bg-orange-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-orange-700"
                >
                  <PackagePlus className="h-4 w-4" />
                  <span>New Inventory Item</span>
                </button>

                {navBtn('expenses', DollarSign, 'Expense Ledger')}
              </nav>
            </div>

            {/* Sidebar System Health Badge */}
            <div className="rounded-lg border border-stone-300 bg-white p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-semibold">
                <span className="flex items-center gap-1 text-stone-600">
                  <Database className="h-3.5 w-3.5 text-orange-600" />
                  IndexedDB Engine
                </span>
                <span className="font-mono text-stone-900 font-bold">v2 Active</span>
              </div>
              <div className="flex items-center justify-between text-[10px] font-semibold">
                <span className="flex items-center gap-1 text-stone-600">
                  <ShieldCheck className="h-3.5 w-3.5 text-orange-600" />
                  Outbox Queue
                </span>
                <span className="font-mono text-stone-900 font-bold">{pendingSyncCount} items</span>
              </div>
            </div>

          </aside>

          {/* Main Layout Area */}
          <div className="flex-1 md:ml-60 flex flex-col min-h-screen">
            <GlobalHeader onAdd={() => setShowAdd(true)} />

            <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto space-y-6">
              {view === 'pos' ? (
                <div className="grid gap-6 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_380px] items-start">
                  
                  {/* Left Catalog Zone */}
                  <section className="space-y-3" aria-label="Product Catalog">
                    <div className="flex items-center justify-between border-b border-stone-300 pb-2">
                      <div>
                        <h2 className="text-base font-bold text-stone-900">
                          Inventory Catalog
                        </h2>
                        <p className="text-xs text-stone-600">
                          Scan barcode or select item to add to active register
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded border border-orange-600/30 bg-orange-50 px-2.5 py-1 text-[10px] font-mono font-bold text-orange-700">
                        <Zap className="h-3 w-3 text-orange-600" />
                        Local-First IDB
                      </span>
                    </div>

                    <div className="rounded-2xl border border-stone-300 bg-white p-4 min-h-[580px] shadow-xs">
                      <Catalog />
                    </div>
                  </section>

                  {/* Right Active Terminal Register */}
                  <aside className="space-y-3 lg:sticky lg:top-20" aria-label="POS Terminal Register">
                    <div className="rounded-2xl border border-stone-300 bg-white p-4 shadow-xs">
                      <div className="mb-3 border-b border-stone-200 pb-2 flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900 flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-orange-600" />
                          Active Register Terminal
                        </h3>
                        <span className="text-[10px] font-mono text-stone-500 font-bold">Term #01</span>
                      </div>
                      <Cart />
                    </div>
                  </aside>

                </div>
              ) : view === 'dashboard' ? (
                <div className="rounded-2xl border border-stone-300 bg-white p-6 shadow-xs">
                  <Dashboard />
                </div>
              ) : (
                <div className="rounded-2xl border border-stone-300 bg-white p-8 shadow-xs text-center py-16">
                  <DollarSign className="h-10 w-10 text-stone-400 mx-auto mb-2" />
                  <h3 className="text-sm font-bold text-stone-900">Expense Ledger</h3>
                  <p className="text-xs text-stone-600 max-w-sm mx-auto mt-1">
                    Manage store operational expenses. All records write atomically to IndexedDB with outbox sync support.
                  </p>
                </div>
              )}
            </main>
          </div>

        </div>

        {/* Modals */}
        {showAdd && <AddItemModal onClose={() => setShowAdd(false)} />}

        {/* Toasts */}
        <ToastContainer toasts={toasts} />
      </div>
    </ToastContext.Provider>
  );
}
