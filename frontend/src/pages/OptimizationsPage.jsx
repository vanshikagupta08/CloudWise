import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Leaf,
  Zap,
  ShieldCheck,
  History,
} from 'lucide-react';
import { api } from '../api';
import KpiCard from '../components/KpiCard';
import EmptyState from '../components/EmptyState';
import { formatCurrency, formatNumber, PROVIDER_META } from '../utils';

export default function OptimizationsPage({ providerFilter, refreshKey, darkMode, onDataChanged, notify }) {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [statusFilter, setStatusFilter] = useState('open');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    api
      .getOptimizations({
        status: statusFilter,
        provider: providerFilter,
        category: categoryFilter,
      })
      .then((res) => {
        setItems(res.optimizations);
        setSummary(res.summary);
        setHistory(res.history || []);
      })
      .catch((err) => notify('error', 'Failed to load optimizations', err.message))
      .finally(() => setLoading(false));
  }, [statusFilter, providerFilter, categoryFilter, notify]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleAction = async (opt, action) => {
    setBusyId(opt.id);
    try {
      if (action === 'apply') {
        const res = await api.applyOptimization(opt.id);
        notify(
          'success',
          'Optimization applied!',
          `Saved ${formatCurrency(res.monthlySavings, { decimals: 2 })}/mo on ${opt.resourceName}.`
        );
      } else if (action === 'dismiss') {
        await api.dismissOptimization(opt.id);
        notify('info', 'Recommendation dismissed', opt.title);
      } else {
        await api.restoreOptimization(opt.id);
        notify('info', 'Recommendation restored', opt.title);
      }
      onDataChanged();
    } catch (err) {
      notify('error', 'Action failed', err.message);
    } finally {
      setBusyId(null);
    }
  };

  const savingsChartData = summary
    ? [
        { name: 'Realized /mo', value: summary.realizedMonthlySavings, color: '#10b981' },
        { name: 'Open Potential /mo', value: summary.potentialMonthlySavings, color: '#6366f1' },
      ]
    : [];

  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tickColor = darkMode ? '#94a3b8' : '#64748b';

  const severityBadge = {
    high: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300',
    medium: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300',
    low: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/15 dark:text-sky-300',
  };

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="Potential Monthly Savings"
            value={formatCurrency(summary.potentialMonthlySavings)}
            subtitle={`${formatCurrency(summary.potentialMonthlySavings * 12)} projected annual`}
            icon={Sparkles}
            accent="indigo"
            trend={`${summary.openCount} open`}
            trendType="neutral"
          />
          <KpiCard
            title="Realized Monthly Savings"
            value={formatCurrency(summary.realizedMonthlySavings)}
            subtitle={`${formatCurrency(summary.realizedMonthlySavings * 12)} locked in/year`}
            icon={CheckCircle2}
            accent="emerald"
            trend={`${summary.appliedCount} applied`}
            trendType="positive"
          />
          <KpiCard
            title="CO₂e Reduction Opportunity"
            value={`${formatNumber(summary.potentialCarbonSavings, 0)} kg`}
            subtitle="Monthly carbon savings available"
            icon={Leaf}
            accent="sky"
          />
          <KpiCard
            title="Dismissed Items"
            value={summary.dismissedCount}
            subtitle="Restorable anytime from filter"
            icon={XCircle}
            accent="amber"
          />
        </div>
      )}

      {/* Savings Progress & History */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="cw-card p-5 xl:col-span-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Savings Realization Tracker
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Applying recommendations directly updates your CloudWise resource inventory and budgets
          </p>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={savingsChartData}
                layout="vertical"
                margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={{ fill: tickColor, fontSize: 12, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => formatCurrency(v, { decimals: 2 })}
                  contentStyle={{
                    borderRadius: 12,
                    border: `1px solid ${gridColor}`,
                    background: darkMode ? '#0f172a' : '#fff',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="value" radius={[0, 10, 10, 0]} barSize={32}>
                  {savingsChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cw-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-emerald-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Savings Ledger</h3>
          </div>
          <div className="max-h-[190px] space-y-2.5 overflow-y-auto pr-1">
            {history.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Apply an optimization to record savings here.
              </p>
            ) : (
              history.map((h, i) => (
                <div
                  key={`${h.date}-${i}`}
                  className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-800 dark:text-slate-100">
                      {h.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {h.date} • {h.provider}
                    </div>
                  </div>
                  <span className="shrink-0 font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    +{formatCurrency(h.monthlySavings)}/mo
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          {[
            { key: 'open', label: 'Open' },
            { key: 'applied', label: 'Applied' },
            { key: 'dismissed', label: 'Dismissed' },
            { key: 'ALL', label: 'All' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          className="cw-input w-auto"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="ALL">All Categories</option>
          <option value="Idle Resource">Idle Resource</option>
          <option value="Right-Sizing">Right-Sizing</option>
          <option value="Spot Migration">Spot Migration</option>
          <option value="Commitment Plan">Commitment Plan</option>
          <option value="Storage Tiering">Storage Tiering</option>
          <option value="Green Region">Green Region</option>
        </select>
      </div>

      {/* Recommendation Cards */}
      {loading && !items.length ? (
        <div className="cw-card p-8 text-center text-sm text-slate-500">
          Analyzing infrastructure optimizations...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No recommendations in this view"
          description="Try switching the status tab or category filter above to see other items."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map((opt) => (
            <div key={opt.id} className="cw-card flex flex-col justify-between p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex rounded-lg px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
                        PROVIDER_META[opt.provider]?.badge
                      }`}
                    >
                      {opt.provider}
                    </span>
                    <span
                      className={`inline-flex rounded-lg px-2 py-0.5 text-[11px] font-semibold uppercase ring-1 ring-inset ${
                        severityBadge[opt.severity] || severityBadge.medium
                      }`}
                    >
                      {opt.severity} impact
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {opt.category}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                    {opt.risk} risk
                  </span>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                  {opt.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {opt.description}
                </p>

                <div className="mt-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Target resource:{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {opt.resourceName}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-4">
                  <div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                      {opt.status === 'applied' ? 'Realized Savings' : 'Est. Savings'}
                    </div>
                    <div className="text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatCurrency(opt.estimatedMonthlySavings, { decimals: 2 })}
                      <span className="text-xs font-medium text-slate-400"> /mo</span>
                    </div>
                  </div>
                  {opt.carbonSavingsKg > 0 && (
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-slate-400">
                        CO₂e Cut
                      </div>
                      <div className="text-sm font-bold text-sky-600 tabular-nums dark:text-sky-400">
                        -{formatNumber(opt.carbonSavingsKg, 0)} kg
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {opt.status === 'open' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === opt.id}
                        onClick={() => handleAction(opt, 'dismiss')}
                        className="cw-btn-secondary py-1.5 px-3 text-xs"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        disabled={busyId === opt.id}
                        onClick={() => handleAction(opt, 'apply')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        {busyId === opt.id ? 'Applying...' : 'Apply Action'}
                      </button>
                    </>
                  )}
                  {opt.status === 'applied' && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Applied
                    </span>
                  )}
                  {opt.status === 'dismissed' && (
                    <button
                      type="button"
                      disabled={busyId === opt.id}
                      onClick={() => handleAction(opt, 'restore')}
                      className="cw-btn-secondary py-1.5 px-3 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restore
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
