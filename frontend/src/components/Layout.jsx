import React, { useState } from 'react';
import {
  LayoutDashboard,
  Server,
  Calculator,
  Sparkles,
  SlidersHorizontal,
  Wallet,
  Cloud,
  Compass,
  Activity,
  Sun,
  Moon,
  Menu,
  X,
  RotateCcw,
  Wifi,
  WifiOff,
  Download,
} from 'lucide-react';
import { api } from '../api';
import { downloadCsv } from '../utils';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'advisor', label: 'Service Advisor', icon: Compass },
  { id: 'calculator', label: 'Cost Calculator', icon: Calculator },
  { id: 'autoscaling', label: '24-Hr Auto-Scaler', icon: Activity },
  { id: 'resources', label: 'Resources', icon: Server },
  { id: 'optimizations', label: 'Optimizations', icon: Sparkles, badgeKey: 'openOptimizations' },
  { id: 'simulator', label: '12-Mo What-If', icon: SlidersHorizontal },
  { id: 'budgets', label: 'Budgets & Alerts', icon: Wallet, badgeKey: 'alertCount' },
];

export default function Layout({
  activeTab,
  onTabChange,
  providerFilter,
  onProviderFilterChange,
  darkMode,
  onToggleDarkMode,
  badges = {},
  apiOnline,
  onResetDemo,
  resetting,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const handleSelectTab = (id) => {
    onTabChange(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => handleSelectTab('dashboard')}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-sky-500 text-white shadow-md shadow-indigo-500/25">
            <Cloud className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-white">
              Cloud<span className="text-indigo-400">Wise</span>
            </div>
            <div className="text-[10px] font-medium uppercase tracking-widest text-slate-400">
              Multi-Cloud FinOps
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Platform
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const badgeVal = item.badgeKey ? badges[item.badgeKey] : 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 ${
                    active ? 'text-white' : 'text-slate-400 group-hover:text-indigo-300'
                  }`}
                />
                {item.label}
              </span>
              {badgeVal > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : item.badgeKey === 'alertCount'
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {badgeVal}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="border-t border-slate-800/80 p-4 space-y-3">
        <div className="rounded-xl bg-slate-800/60 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">API Engine</span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                apiOnline ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {apiOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {apiOnline ? 'Live' : 'Offline'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Local JSON persistence active. Zero external setup required.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          disabled={resetting}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/40 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
        >
          <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
          {resetting ? 'Resetting...' : 'Reset Demo Data'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 shrink-0 bg-slate-950 border-r border-slate-800/80 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 h-full w-64 bg-slate-950 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/85">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Global Provider Filter Pills */}
            <div className="hidden items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1 md:flex dark:border-slate-700 dark:bg-slate-800">
              {['ALL', 'AWS', 'Azure', 'GCP'].map((p) => {
                const active = providerFilter === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onProviderFilterChange(p)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-900 dark:text-indigo-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {p === 'ALL' ? 'All Clouds' : p}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => downloadCsv(api.exportCsvUrl())}
              className="cw-btn-secondary hidden sm:inline-flex py-1.5 px-3 text-xs"
              title="Export CSV report"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
              aria-label="Toggle color theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
