import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
} from 'recharts';
import { SlidersHorizontal, TrendingDown, Leaf, DollarSign, RotateCcw, Sparkles } from 'lucide-react';
import { api } from '../api';
import KpiCard from '../components/KpiCard';
import { formatCurrency, formatNumber } from '../utils';

const PRESETS = {
  balanced: {
    label: 'Balanced FinOps',
    params: {
      trafficGrowthPct: 25,
      reservedCoveragePct: 45,
      spotAdoptionPct: 20,
      autoScalingEfficiency: 18,
      greenRegionShiftPct: 40,
    },
  },
  aggressive: {
    label: 'Max Savings',
    params: {
      trafficGrowthPct: 25,
      reservedCoveragePct: 60,
      spotAdoptionPct: 35,
      autoScalingEfficiency: 35,
      greenRegionShiftPct: 65,
    },
  },
  green: {
    label: 'Net-Zero Green Cloud',
    params: {
      trafficGrowthPct: 25,
      reservedCoveragePct: 40,
      spotAdoptionPct: 25,
      autoScalingEfficiency: 25,
      greenRegionShiftPct: 95,
    },
  },
  viral: {
    label: 'Viral Traffic Spike (120%)',
    params: {
      trafficGrowthPct: 120,
      reservedCoveragePct: 50,
      spotAdoptionPct: 30,
      autoScalingEfficiency: 32,
      greenRegionShiftPct: 50,
    },
  },
};

export default function SimulatorPage({ refreshKey, darkMode, notify }) {
  const [params, setParams] = useState(PRESETS.balanced.params);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      api
        .simulateWhatIf(params)
        .then((res) => {
          if (active) setResult(res);
        })
        .catch((err) => {
          if (active) notify('error', 'Simulation failed', err.message);
        });
    }, 90);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [params, refreshKey, notify]);

  const update = (key, val) => setParams((prev) => ({ ...prev, [key]: val }));

  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tickColor = darkMode ? '#94a3b8' : '#64748b';

  const sliders = [
    {
      key: 'trafficGrowthPct',
      label: 'Expected Annual Traffic Growth',
      min: -20,
      max: 200,
      suffix: '%',
      hint: 'Simulates organic user growth or hackathon launch spike',
    },
    {
      key: 'reservedCoveragePct',
      label: 'Reserved Instance Coverage',
      min: 0,
      max: 100,
      suffix: '%',
      hint: 'Steady workloads migrated to 1–3Y commitment plans',
    },
    {
      key: 'spotAdoptionPct',
      label: 'Spot / Preemptible Compute Share',
      min: 0,
      max: 80,
      suffix: '%',
      hint: 'Batch, ETL, and stateless workers moved to Spot capacity',
    },
    {
      key: 'autoScalingEfficiency',
      label: 'Auto-Scaling Waste Reduction',
      min: 0,
      max: 50,
      suffix: '%',
      hint: 'Eliminates over-provisioned headroom during off-peak hours',
    },
    {
      key: 'greenRegionShiftPct',
      label: 'Renewable Region Migration',
      min: 0,
      max: 100,
      suffix: '%',
      hint: 'Shifts workloads to low-carbon regions (Oregon / EU-North)',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Preset Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            12-Month What-If FinOps & Sustainability Simulator
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Model scaling events, commitment mixes, and green-region shifts against your live fleet
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.entries(PRESETS).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              onClick={() => setParams(preset.params)}
              className="cw-btn-secondary py-1.5 px-3 text-xs"
            >
              <Sparkles className="h-3 w-3 text-indigo-500" />
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Output Row */}
      {result && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="Annual Baseline Spend"
            value={formatCurrency(result.annualBaseline)}
            subtitle={`Starting from ${formatCurrency(result.currentMonthlySpend)}/mo`}
            icon={DollarSign}
            accent="amber"
          />
          <KpiCard
            title="Simulated Optimized Spend"
            value={formatCurrency(result.annualOptimized)}
            subtitle={`Effective discount rate: ${result.effectiveDiscountPct}%`}
            icon={SlidersHorizontal}
            accent="indigo"
          />
          <KpiCard
            title="Projected Annual Savings"
            value={formatCurrency(result.annualSavings)}
            subtitle={`Month 12 saves ${formatCurrency(result.endMonthSavings)}/mo`}
            icon={TrendingDown}
            accent="emerald"
            trend={`${result.annualSavingsPct}% saved`}
            trendType="positive"
          />
          <KpiCard
            title="Annual Carbon Avoided"
            value={`${formatNumber(result.annualCarbonSaved, 0)} kg`}
            subtitle={`CO₂e ≈ ${formatNumber(result.treesEquivalent)} mature trees/yr`}
            icon={Leaf}
            accent="sky"
            trend="Green impact"
            trendType="positive"
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Controls */}
        <div className="cw-card p-5 xl:col-span-4 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Simulation Levers
            </h3>
            <button
              type="button"
              onClick={() => setParams(PRESETS.balanced.params)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <div className="space-y-5">
            {sliders.map((s) => (
              <div key={s.key}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label className="font-semibold text-slate-800 dark:text-slate-100">
                    {s.label}
                  </label>
                  <span className="rounded-lg bg-indigo-50 px-2 py-0.5 font-extrabold text-indigo-700 tabular-nums dark:bg-indigo-500/15 dark:text-indigo-300">
                    {params[s.key]}
                    {s.suffix}
                  </span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={params[s.key]}
                  onChange={(e) => update(s.key, Number(e.target.value))}
                  className="cw-slider w-full"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{s.hint}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Charts */}
        <div className="xl:col-span-8 space-y-5">
          <div className="cw-card p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Projected Monthly Spend: Baseline vs Simulated Strategy
            </h3>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Models gradual FinOps adoption ramp across 12 months
            </p>
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={result?.series || []} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="simOptGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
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
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="baselineCost"
                    name="Unoptimized Baseline"
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    strokeDasharray="6 4"
                    dot={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="optimizedCost"
                    name="Simulated Optimized Cost"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#simOptGrad)"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="cw-card p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Carbon Footprint Trajectory (kg CO₂e / month)
            </h3>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Combined emissions impact from right-sizing & renewable datacenter shift
            </p>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={result?.series || []} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="carbBase" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#64748b" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#64748b" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="carbOpt" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v) => `${formatNumber(v, 0)} kg CO₂e`}
                    contentStyle={{
                      borderRadius: 12,
                      border: `1px solid ${gridColor}`,
                      background: darkMode ? '#0f172a' : '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area
                    type="monotone"
                    dataKey="baselineCarbon"
                    name="Baseline Emissions"
                    stroke="#64748b"
                    strokeWidth={2}
                    fill="url(#carbBase)"
                  />
                  <Area
                    type="monotone"
                    dataKey="optimizedCarbon"
                    name="Green Cloud Target"
                    stroke="#0ea5e9"
                    strokeWidth={2.5}
                    fill="url(#carbOpt)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
