import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Server,
  DollarSign,
  Cpu,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import KpiCard from '../components/KpiCard';
import { formatCurrency, formatNumber } from '../utils';

const DEFAULT_PARAMS = {
  pattern: 'campus',
  baseWorkload: 150,
  capacityPerInstance: 110,
  initialInstances: 2,
  scaleUpThreshold: 80,
  scaleDownThreshold: 30,
  minInstances: 1,
  maxInstances: 5,
  hourlyCostPerInstance: 0.21,
};

export default function AutoScalingPage({ darkMode, notify }) {
  const [patterns, setPatterns] = useState([]);
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [result, setResult] = useState(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    api
      .getAutoScalingPatterns()
      .then((res) => setPatterns(res.patterns || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      api
        .simulateAutoScaling(params)
        .then((res) => {
          if (active) setResult(res);
        })
        .catch((err) => {
          if (active) notify('error', 'Auto-scaling simulation failed', err.message);
        });
    }, 90);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [params, notify]);

  const update = (k, v) => setParams((prev) => ({ ...prev, [k]: v }));

  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tickColor = darkMode ? '#94a3b8' : '#64748b';

  const actionMeta = {
    scale_up: {
      label: 'SCALE UP',
      icon: ArrowUpRight,
      badge: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300',
    },
    scale_down: {
      label: 'SCALE DOWN',
      icon: ArrowDownRight,
      badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300',
    },
    capped_max: {
      label: 'MAX CAP (5)',
      icon: AlertTriangle,
      badge: 'bg-amber-50 text-amber-800 ring-amber-600/25 dark:bg-amber-500/15 dark:text-amber-300',
    },
    at_min: {
      label: 'MIN (1)',
      icon: Server,
      badge: 'bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300',
    },
    steady: {
      label: 'STEADY',
      icon: Activity,
      badge: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20 dark:bg-indigo-500/15 dark:text-indigo-300',
    },
  };

  return (
    <div className="space-y-6">
      {/* Header + Policy Pills */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            24-Hour Auto-Scaling Simulator
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Simulates hourly workload & CPU utilization from 00:00 to 23:00 with automatic instance scaling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300">
            <ArrowUpRight className="h-3.5 w-3.5" /> Scale UP &gt; {params.scaleUpThreshold}% CPU
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300">
            <ArrowDownRight className="h-3.5 w-3.5" /> Scale DOWN &lt; {params.scaleDownThreshold}% CPU
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 ring-1 ring-inset ring-indigo-600/20 dark:bg-indigo-500/15 dark:text-indigo-300">
            <Server className="h-3.5 w-3.5" /> Bounds: {params.minInstances}–{params.maxInstances} Instances
          </span>
        </div>
      </div>

      {/* Controls Card */}
      <div className="cw-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(patterns.length
              ? patterns
              : [
                  { key: 'campus', label: 'University Campus Portal' },
                  { key: 'business', label: 'SaaS Business Hours' },
                  { key: 'ecommerce', label: 'Flash Sale / E-Commerce' },
                  { key: 'spike', label: 'Sudden Viral Traffic Spike' },
                  { key: 'night-batch', label: 'Nightly ETL & Batch Jobs' },
                ]
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => update('pattern', p.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  params.pattern === p.key
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setParams(DEFAULT_PARAMS)}
            className="cw-btn-secondary py-1.5 px-3 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Rules
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Base Workload</span>
              <span className="font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                {params.baseWorkload} req/m
              </span>
            </div>
            <input
              type="range"
              min="50"
              max="450"
              step="10"
              className="cw-slider w-full"
              value={params.baseWorkload}
              onChange={(e) => update('baseWorkload', Number(e.target.value))}
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Capacity / Instance</span>
              <span className="font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                {params.capacityPerInstance} req/m
              </span>
            </div>
            <input
              type="range"
              min="60"
              max="260"
              step="10"
              className="cw-slider w-full"
              value={params.capacityPerInstance}
              onChange={(e) => update('capacityPerInstance', Number(e.target.value))}
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Initial Instances (00:00)</span>
              <span className="font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                {params.initialInstances} node{params.initialInstances > 1 ? 's' : ''}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              className="cw-slider w-full"
              value={params.initialInstances}
              onChange={(e) => update('initialInstances', Number(e.target.value))}
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Cost / Instance-Hr</span>
              <span className="font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                ${params.hourlyCostPerInstance.toFixed(2)}/hr
              </span>
            </div>
            <input
              type="range"
              min="0.05"
              max="1.50"
              step="0.01"
              className="cw-slider w-full"
              value={params.hourlyCostPerInstance}
              onChange={(e) => update('hourlyCostPerInstance', Number(e.target.value))}
            />
          </div>
        </div>
      </div>

      {/* KPI Row */}
      {result && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="Scaling Events (24h)"
            value={result.summary.totalEvents}
            subtitle={`${result.summary.scaleUpCount} scale-up • ${result.summary.scaleDownCount} scale-down`}
            icon={Zap}
            accent="indigo"
            trend={result.summary.overloadHours > 0 ? `${result.summary.overloadHours}h near cap` : 'Smooth'}
            trendType={result.summary.overloadHours > 0 ? 'negative' : 'positive'}
          />
          <KpiCard
            title="Instance Range Used"
            value={`${result.summary.minUsedInstances} → ${result.summary.peakInstances}`}
            subtitle={`${result.summary.totalInstanceHours} total instance-hours (max 120)`}
            icon={Server}
            accent="sky"
            trend="Min 1 / Max 5"
            trendType="neutral"
          />
          <KpiCard
            title="Avg CPU (After Scaling)"
            value={`${result.summary.avgCpuAfter}%`}
            subtitle={`Peak unscaled CPU: ${result.summary.peakCpuBefore}%`}
            icon={Cpu}
            accent="amber"
            trend={`Target 30–80%`}
            trendType="neutral"
          />
          <KpiCard
            title="Daily Cost vs Static Max"
            value={formatCurrency(result.summary.estimatedDailyCost, { decimals: 2 })}
            subtitle={`Static 5-node cost: ${formatCurrency(result.summary.staticMaxDailyCost, { decimals: 2 })}/day`}
            icon={DollarSign}
            accent="emerald"
            trend={`${result.summary.savingsVsMaxPct}% saved`}
            trendType="positive"
          />
        </div>
      )}

      {/* Charts */}
      {result && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {/* CPU Utilization vs Thresholds */}
          <div className="cw-card p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Hourly CPU Utilization (%)
            </h3>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Dashed reference lines show Scale UP (&gt;80%) and Scale DOWN (&lt;30%) rules
            </p>
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={result.hourly} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cpuAfterGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="hour" tick={{ fill: tickColor, fontSize: 10 }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    formatter={(val, name) => [`${val}%`, name]}
                    contentStyle={{
                      borderRadius: 12,
                      border: `1px solid ${gridColor}`,
                      background: darkMode ? '#0f172a' : '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine
                    y={params.scaleUpThreshold}
                    stroke="#f43f5e"
                    strokeDasharray="5 5"
                    label={{ value: `Scale UP ${params.scaleUpThreshold}%`, position: 'insideTopRight', fill: '#f43f5e', fontSize: 10 }}
                  />
                  <ReferenceLine
                    y={params.scaleDownThreshold}
                    stroke="#10b981"
                    strokeDasharray="5 5"
                    label={{ value: `Scale DOWN ${params.scaleDownThreshold}%`, position: 'insideBottomRight', fill: '#10b981', fontSize: 10 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cpuBefore"
                    name="CPU Before Action"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="cpuAfter"
                    name="CPU After Scaling"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    fill="url(#cpuAfterGrad)"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Workload & Active Instances Step Chart */}
          <div className="cw-card p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Workload Demand & Active Instances (1–5)
            </h3>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Requests/min (bars) paired with active instance count (step line)
            </p>
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={result.hourly} margin={{ top: 10, right: 8, left: -6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="hour" tick={{ fill: tickColor, fontSize: 10 }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    tick={{ fill: '#10b981', fontSize: 11, fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: `1px solid ${gridColor}`,
                      background: darkMode ? '#0f172a' : '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    yAxisId="left"
                    dataKey="workload"
                    name="Workload (req/min)"
                    fill="#0ea5e9"
                    fillOpacity={0.55}
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="right"
                    type="stepAfter"
                    dataKey="instances"
                    name="Active Instances"
                    stroke="#10b981"
                    strokeWidth={3}
                    dot={{ r: 3, fill: '#10b981' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Scaling Events Timeline */}
      {result && (
        <div className="cw-card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Scaling Events Log ({result.events.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Every threshold-triggered scale-up, scale-down, and max-capacity cap event
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTable((s) => !s)}
              className="cw-btn-secondary py-1.5 px-3 text-xs"
            >
              {showTable ? 'Hide 24-Hour Table' : 'Show Full 24-Hour Table'}
            </button>
          </div>

          {result.events.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
              No scaling events triggered under the current workload and capacity settings. Try lowering
              capacity/instance or picking the Flash Sale / Viral Spike preset!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {result.events.map((evt) => {
                const meta = actionMeta[evt.action] || actionMeta.steady;
                const Icon = meta.icon;
                return (
                  <div
                    key={evt.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="shrink-0 rounded-lg bg-white px-2.5 py-1.5 font-extrabold text-slate-900 tabular-nums shadow-sm dark:bg-slate-900 dark:text-white">
                      {evt.hour}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${meta.badge}`}>
                          <Icon className="h-3 w-3" />
                          {meta.label}
                        </span>
                        <span className="font-bold text-slate-800 tabular-nums dark:text-slate-100">
                          {evt.fromInstances} → {evt.toInstances} instances
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {formatNumber(evt.workload)} req/m
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                        {evt.reason}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Optional Full 24-Hour Telemetry Table */}
          {showTable && (
            <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-3.5 py-2.5">Hour</th>
                    <th className="px-3.5 py-2.5 text-right">Workload</th>
                    <th className="px-3.5 py-2.5 text-right">CPU Before</th>
                    <th className="px-3.5 py-2.5 text-center">Action</th>
                    <th className="px-3.5 py-2.5 text-right">Instances</th>
                    <th className="px-3.5 py-2.5 text-right">CPU After</th>
                    <th className="px-3.5 py-2.5 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {result.hourly.map((row) => {
                    const meta = actionMeta[row.action] || actionMeta.steady;
                    return (
                      <tr key={row.hour} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2 font-bold text-slate-900 tabular-nums dark:text-white">
                          {row.hour}
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums text-slate-700 dark:text-slate-300">
                          {formatNumber(row.workload)} req/m
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                          {row.rawCpuBefore}%
                        </td>
                        <td className="px-3.5 py-2 text-center">
                          <span className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${meta.badge}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums font-bold text-slate-900 dark:text-white">
                          {row.instances}
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums font-semibold text-indigo-600 dark:text-indigo-400">
                          {row.rawCpuAfter}%
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(row.hourCost, { decimals: 2 })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
