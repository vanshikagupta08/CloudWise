import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import {
  DollarSign,
  Sparkles,
  Leaf,
  Gauge,
  ArrowRight,
  Zap,
  AlertTriangle,
  Server,
  TrendingDown,
} from 'lucide-react';
import { api } from '../api';
import KpiCard from '../components/KpiCard';
import { formatCurrency, formatNumber, PROVIDER_META } from '../utils';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <div className="mb-1.5 font-semibold text-slate-900 dark:text-white">{label}</div>
      <div className="space-y-1">
        {payload.map((entry) => (
          entry.value != null && (
            <div key={entry.dataKey} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full" style={{ background: entry.color }} />
                {entry.name}
              </span>
              <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                {formatCurrency(entry.value, { decimals: 0 })}
              </span>
            </div>
          )
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage({
  providerFilter,
  refreshKey,
  darkMode,
  onNavigate,
  onDataChanged,
  notify,
}) {
  const [range, setRange] = useState('12m');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [applyingId, setApplyingId] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getDashboard({ provider: providerFilter, range })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) notify('error', 'Failed to load dashboard', err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [providerFilter, range, refreshKey, notify]);

  const handleQuickApply = async (opt) => {
    setApplyingId(opt.id);
    try {
      const res = await api.applyOptimization(opt.id);
      notify(
        'success',
        'Optimization applied',
        `Saved ${formatCurrency(res.monthlySavings, { decimals: 2 })}/mo on ${opt.resourceName}.`
      );
      onDataChanged();
    } catch (err) {
      notify('error', 'Action failed', err.message);
    } finally {
      setApplyingId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="cw-card h-32 bg-slate-100 dark:bg-slate-800/60" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="cw-card h-80 xl:col-span-2 bg-slate-100 dark:bg-slate-800/60" />
          <div className="cw-card h-80 bg-slate-100 dark:bg-slate-800/60" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { summary, trend, spendByProvider, spendByService, topOptimizations, budgets } = data;
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tickColor = darkMode ? '#94a3b8' : '#64748b';

  return (
    <div className="space-y-6">
      {/* Compact Hero Action Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-sky-600 p-5 text-white shadow-soft sm:p-6">
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              FinOps Intelligence Summary
            </div>
            <h2 className="mt-2.5 text-xl font-extrabold tracking-tight sm:text-2xl">
              Save {formatCurrency(summary.potentialSavings)}/month across{' '}
              {providerFilter === 'ALL' ? 'all cloud providers' : providerFilter}
            </h2>
            <p className="mt-1 text-sm text-indigo-100">
              {summary.openOptimizations} actionable recommendation
              {summary.openOptimizations === 1 ? '' : 's'} detected • {summary.idleCount} idle resource
              {summary.idleCount === 1 ? '' : 's'} burning budget •{' '}
              {formatCurrency(summary.realizedSavings)}/mo already realized.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('optimizations')}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
            >
              Review Savings
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('calculator')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              Compare Clouds
            </button>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Monthly Cloud Spend"
          value={formatCurrency(summary.totalMonthlySpend)}
          subtitle={`Annual run rate: ${formatCurrency(summary.annualRunRate)}`}
          icon={DollarSign}
          accent="indigo"
          trend={`Fcst ${formatCurrency(summary.forecastedMonthlySpend)}`}
          trendType="neutral"
        />
        <KpiCard
          title="Potential Monthly Savings"
          value={formatCurrency(summary.potentialSavings)}
          subtitle={`${summary.openOptimizations} open opportunities • ${formatCurrency(summary.realizedSavings)} saved`}
          icon={TrendingDown}
          accent="emerald"
          trend={`${summary.savingsPct}% reducible`}
          trendType="positive"
        />
        <KpiCard
          title="Fleet Efficiency Score"
          value={`${summary.avgEfficiency}/100`}
          subtitle={`${summary.runningResources} running • ${summary.stoppedResources} stopped`}
          icon={Gauge}
          accent="sky"
          trend={summary.avgEfficiency >= 75 ? 'Healthy' : 'Needs tuning'}
          trendType={summary.avgEfficiency >= 75 ? 'positive' : 'negative'}
        />
        <KpiCard
          title="Monthly Carbon Footprint"
          value={`${formatNumber(summary.totalCarbonKg, 0)} kg`}
          subtitle={`CO₂e ≈ ${formatNumber(summary.treesEquivalent)} trees/year to offset`}
          icon={Leaf}
          accent="amber"
          trend={summary.alertCount > 0 ? `${summary.alertCount} budget alerts` : 'On track'}
          trendType={summary.alertCount > 0 ? 'negative' : 'positive'}
        />
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Spend Trend Area Chart */}
        <div className="cw-card p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Spend Trend vs Optimized Baseline
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Actual spend trajectory compared with CloudWise target baseline & forecast
              </p>
            </div>
            <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              {[
                { key: '7d', label: '7D' },
                { key: '30d', label: '30D' },
                { key: '90d', label: '3M' },
                { key: '12m', label: '12M' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRange(opt.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    range === opt.key
                      ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-900 dark:text-indigo-300'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradActual" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradOpt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="actual"
                  name="Actual Spend"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  fill="url(#gradActual)"
                  connectNulls={false}
                />
                <Area
                  type="monotone"
                  dataKey="forecast"
                  name="Forecast"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  fillOpacity={0}
                />
                <Area
                  type="monotone"
                  dataKey="optimized"
                  name="Optimized Target"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#gradOpt)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" /> Actual Spend
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Optimized Target
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Forecast
            </span>
          </div>
        </div>

        {/* Spend by Cloud Provider Donut */}
        <div className="cw-card flex flex-col p-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Spend by Cloud Provider
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active monthly distribution across AWS, Azure & GCP
            </p>
          </div>

          <div className="relative my-2 h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={spendByProvider}
                  dataKey="value"
                  nameKey="provider"
                  innerRadius={58}
                  outerRadius={86}
                  paddingAngle={4}
                  stroke="none"
                >
                  {spendByProvider.map((entry) => (
                    <Cell
                      key={entry.provider}
                      fill={PROVIDER_META[entry.provider]?.color || '#6366f1'}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatCurrency(value, { decimals: 2 })}
                  contentStyle={{
                    borderRadius: 12,
                    border: `1px solid ${gridColor}`,
                    background: darkMode ? '#0f172a' : '#fff',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Total Active
              </span>
              <span className="text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatCurrency(
                  spendByProvider.reduce((s, p) => s + p.value, 0),
                  { decimals: 0 }
                )}
              </span>
            </div>
          </div>

          <div className="mt-auto space-y-2.5">
            {spendByProvider.map((p) => {
              const total = spendByProvider.reduce((s, x) => s + x.value, 0) || 1;
              const pct = Math.round((p.value / total) * 100);
              return (
                <div
                  key={p.provider}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: PROVIDER_META[p.provider]?.color }}
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {p.provider}
                    </span>
                    <span className="text-slate-400">({p.count})</span>
                  </div>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">{pct}%</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatCurrency(p.value)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Service Breakdown + Quick Optimizations + Budget Health */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Service Category Bar Chart */}
        <div className="cw-card p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Cost by Service Type
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Monthly spend breakdown per infrastructure layer
          </p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={spendByService}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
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
                  dataKey="service"
                  width={84}
                  tick={{ fill: tickColor, fontSize: 11, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => [formatCurrency(v, { decimals: 2 }), 'Monthly Spend']}
                  contentStyle={{
                    borderRadius: 12,
                    border: `1px solid ${gridColor}`,
                    background: darkMode ? '#0f172a' : '#fff',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="cost" fill="#6366f1" radius={[0, 8, 8, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Quick-Apply Optimizations */}
        <div className="cw-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Top Savings Actions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                One-click apply updates live inventory
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('optimizations')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              View all
            </button>
          </div>

          <div className="space-y-3">
            {topOptimizations.length === 0 ? (
              <div className="rounded-xl bg-emerald-50 p-4 text-center text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                All high-impact recommendations have been applied!
              </div>
            ) : (
              topOptimizations.map((opt) => (
                <div
                  key={opt.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                          PROVIDER_META[opt.provider]?.badge
                        }`}
                      >
                        {opt.provider}
                      </span>
                      <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {opt.category}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {opt.title}
                    </p>
                    <p className="mt-0.5 text-[11px] font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                      Save {formatCurrency(opt.estimatedMonthlySavings)}/mo
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={applyingId === opt.id}
                    onClick={() => handleQuickApply(opt)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <Zap className="h-3 w-3" />
                    {applyingId === opt.id ? '...' : 'Apply'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Budget Health Strip */}
        <div className="cw-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Budget Health
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time burn rate against monthly caps
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Manage
            </button>
          </div>

          <div className="space-y-4">
            {budgets.map((b) => {
              const barColor =
                b.status === 'exceeded'
                  ? 'bg-rose-500'
                  : b.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';
              return (
                <div key={b.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 truncate font-semibold text-slate-800 dark:text-slate-100">
                      {b.status !== 'healthy' && (
                        <AlertTriangle
                          className={`h-3.5 w-3.5 shrink-0 ${
                            b.status === 'exceeded' ? 'text-rose-500' : 'text-amber-500'
                          }`}
                        />
                      )}
                      {b.name}
                    </span>
                    <span className="shrink-0 font-bold text-slate-700 tabular-nums dark:text-slate-300">
                      {b.percentUsed}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${Math.min(100, b.percentUsed)}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    <span>{formatCurrency(b.currentSpend)} spent</span>
                    <span>Cap {formatCurrency(b.monthlyLimit)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="cw-btn-secondary mt-5 w-full text-xs"
          >
            <Server className="h-3.5 w-3.5" />
            Inspect All {summary.totalResources} Resources
          </button>
        </div>
      </div>
    </div>
  );
}
