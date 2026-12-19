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
  AlertTriangle,
  Settings2,
  Save,
  RotateCcw,
  GraduationCap,
  Check,
  X,
} from 'lucide-react';
import { api } from '../api';
import { formatNumber } from '../utils';

const DEFAULT_ABES_CONFIG = {
  vcpu: 4,
  ramGb: 16,
  instances: 2,
  hoursPerDay: 24,
  os: 'linux',
  storageStandardGb: 400,
  storageSsdGb: 120,
  storageArchiveGb: 250,
  bandwidthEgressGb: 200,
  dbVcpu: 2,
  dbRamGb: 8,
  dbStorageGb: 150,
  backupGb: 100,
  loadBalancers: 1,
  pricingModel: 'on-demand',
  applyAcademicDiscount: true,
};

const BAR_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
const INR_RATE = 84; // illustrative conversion for student demos

const RATE_FIELDS = [
  { key: 'vcpuPerHour', label: 'vCPU Rate ($/vCPU-hr)', step: '0.001' },
  { key: 'ramGbPerHour', label: 'RAM Rate ($/GB-hr)', step: '0.0001' },
  { key: 'storageStandardGbMonth', label: 'Standard Storage ($/GB-mo)', step: '0.001' },
  { key: 'storageSsdGbMonth', label: 'SSD Block Storage ($/GB-mo)', step: '0.005' },
  { key: 'storageArchiveGbMonth', label: 'Archive Storage ($/GB-mo)', step: '0.0005' },
  { key: 'bandwidthEgressGb', label: 'Egress Bandwidth ($/GB)', step: '0.005' },
  { key: 'freeEgressGbMonth', label: 'Free Egress Tier (GB/mo)', step: '1' },
  { key: 'managedDbVcpuHour', label: 'DB vCPU Rate ($/vCPU-hr)', step: '0.001' },
  { key: 'managedDbRamGbHour', label: 'DB RAM Rate ($/GB-hr)', step: '0.0005' },
  { key: 'managedDbStorageGbMonth', label: 'DB Storage ($/GB-mo)', step: '0.005' },
  { key: 'backupGbMonth', label: 'Auto Backup ($/GB-mo)', step: '0.005' },
  { key: 'loadBalancerMonth', label: 'Load Balancer ($/mo each)', step: '0.5' },
  { key: 'windowsOsMultiplier', label: 'Windows OS Multiplier (×)', step: '0.02' },
  { key: 'reserved1yDiscountPct', label: '1-Yr Reserved Discount (%)', step: '1' },
  { key: 'reserved3yDiscountPct', label: '3-Yr Reserved Discount (%)', step: '1' },
  { key: 'academicDiscountPct', label: 'ABES Academic Discount (%)', step: '1' },
];

export default function AbesCalculatorSection({ darkMode, notify }) {
  const [config, setConfig] = useState(DEFAULT_ABES_CONFIG);
  const [rateCard, setRateCard] = useState(null);
  const [estimate, setEstimate] = useState(null);
  const [currency, setCurrency] = useState('USD'); // USD | INR

  const [showEditor, setShowEditor] = useState(false);
  const [draftRates, setDraftRates] = useState(null);
  const [draftIsSample, setDraftIsSample] = useState(true);
  const [savingRates, setSavingRates] = useState(false);

  const fmt = useCallback(
    (usd, decimals = 2) => {
      const val = currency === 'INR' ? Number(usd || 0) * INR_RATE : Number(usd || 0);
      return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
        style: 'currency',
        currency,
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(val);
    },
    [currency]
  );

  const loadRateCard = useCallback(() => {
    api
      .getAbesRateCard()
      .then((res) => {
        setRateCard(res.rateCard);
        setDraftRates({ ...res.rateCard.rates });
        setDraftIsSample(Boolean(res.rateCard.isSampleRates));
      })
      .catch((err) => notify('error', 'Failed to load ABES rate card', err.message));
  }, [notify]);

  useEffect(() => {
    loadRateCard();
  }, [loadRateCard]);

  // Live backend estimate calculation using the stored ABES rate card
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      api
        .estimateAbesCost(config)
        .then((res) => {
          if (active) setEstimate(res);
        })
        .catch((err) => {
          if (active) notify('error', 'ABES estimation error', err.message);
        });
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [config, rateCard, notify]);

  const update = (k, v) => setConfig((prev) => ({ ...prev, [k]: v }));

  const handleSaveRates = async (e) => {
    e.preventDefault();
    setSavingRates(true);
    try {
      const numericRates = {};
      RATE_FIELDS.forEach((f) => {
        numericRates[f.key] = Number(draftRates[f.key] ?? 0);
      });
      const res = await api.updateAbesRateCard({
        isSampleRates: draftIsSample,
        label: draftIsSample
          ? 'ABES Cloud Sample Rate Card (Fictional)'
          : 'ABES Cloud Custom Official Rate Card',
        disclaimer: draftIsSample
          ? 'SAMPLE FICTIONAL RATES ONLY — These illustrative unit prices are used for hackathon demonstration and cost modeling until official ABES Cloud rates are provided.'
          : 'Using custom user-configured official ABES Cloud rate card values.',
        rates: numericRates,
      });
      setRateCard(res.rateCard);
      setShowEditor(false);
      notify('success', 'ABES rate card saved', 'All monthly estimates recalculated immediately.');
    } catch (err) {
      notify('error', 'Save failed', err.message);
    } finally {
      setSavingRates(false);
    }
  };

  const handleResetRates = async () => {
    try {
      const res = await api.resetAbesRateCard();
      setRateCard(res.rateCard);
      setDraftRates({ ...res.rateCard.rates });
      setDraftIsSample(true);
      notify('info', 'Rate card reset', 'Restored default fictional ABES sample rates.');
    } catch (err) {
      notify('error', 'Reset failed', err.message);
    }
  };

  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tickColor = darkMode ? '#94a3b8' : '#64748b';

  return (
    <div className="space-y-5">
      {/* Prominent Sample Rate Disclaimer Banner */}
      <div
        className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
          rateCard?.isSampleRates !== false
            ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/70 dark:bg-amber-500/10 dark:text-amber-100'
            : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700/70 dark:bg-emerald-500/10 dark:text-emerald-100'
        }`}
      >
        <div className="flex items-start gap-3">
          <AlertTriangle
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              rateCard?.isSampleRates !== false ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'
            }`}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold">
                {rateCard?.label || 'ABES Cloud Sample Rate Card (Fictional)'}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  rateCard?.isSampleRates !== false
                    ? 'bg-amber-200/80 text-amber-900 dark:bg-amber-500/30 dark:text-amber-200'
                    : 'bg-emerald-200/80 text-emerald-900 dark:bg-emerald-500/30 dark:text-emerald-200'
                }`}
              >
                {rateCard?.isSampleRates !== false ? 'Sample Fictional Rates' : 'Custom Official Rates'}
              </span>
            </div>
            <p className="mt-0.5 text-xs opacity-90">
              {rateCard?.disclaimer ||
                'SAMPLE FICTIONAL RATES ONLY — Replace with official ABES Cloud rates anytime via Configure Rate Card.'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-black/10 bg-white/70 p-0.5 text-xs dark:border-white/15 dark:bg-slate-900/50">
            {['USD', 'INR'].map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrency(cur)}
                className={`rounded-lg px-2.5 py-1 font-bold transition ${
                  currency === cur
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {cur}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowEditor((s) => !s)}
            className="cw-btn-primary py-2 px-3 text-xs"
          >
            <Settings2 className="h-3.5 w-3.5" />
            {showEditor ? 'Close Rate Editor' : 'Configure Rate Card'}
          </button>
        </div>
      </div>

      {/* Collapsible Editable ABES Rate Card Panel */}
      {showEditor && draftRates && (
        <form onSubmit={handleSaveRates} className="cw-card border-indigo-200 p-5 space-y-4 dark:border-indigo-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Editable ABES Cloud Rate Card
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Changes are persisted to the backend and immediately recalculate all estimates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {RATE_FIELDS.map((f) => (
              <div key={f.key}>
                <label className="cw-label normal-case text-[11px]">{f.label}</label>
                <input
                  type="number"
                  min="0"
                  step={f.step}
                  className="cw-input tabular-nums"
                  value={draftRates[f.key]}
                  onChange={(e) =>
                    setDraftRates((prev) => ({ ...prev, [f.key]: e.target.value }))
                  }
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={draftIsSample}
                onChange={(e) => setDraftIsSample(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              Mark as <strong>Sample / Fictional Rates</strong> (uncheck once official ABES rates are entered)
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetRates}
                className="cw-btn-secondary text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Sample Defaults
              </button>
              <button type="submit" disabled={savingRates} className="cw-btn-primary text-xs">
                <Save className="h-3.5 w-3.5" />
                {savingRates ? 'Saving...' : 'Save Rate Card'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Calculator Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Inputs */}
        <div className="cw-card p-5 xl:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                ABES Resource Sizing
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adjust workload units to calculate monthly bill
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfig(DEFAULT_ABES_CONFIG)}
              className="cw-btn-secondary py-1 px-2.5 text-xs"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          <div className="space-y-3 rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/40">
            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Compute
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cw-label">vCPUs / Instance</label>
                <input
                  type="number"
                  min="1"
                  max="128"
                  className="cw-input tabular-nums"
                  value={config.vcpu}
                  onChange={(e) => update('vcpu', Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <div>
                <label className="cw-label">RAM (GB) / Instance</label>
                <input
                  type="number"
                  min="1"
                  max="1024"
                  className="cw-input tabular-nums"
                  value={config.ramGb}
                  onChange={(e) => update('ramGb', Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <div>
                <label className="cw-label">Instances</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  className="cw-input tabular-nums"
                  value={config.instances}
                  onChange={(e) => update('instances', Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <div>
                <label className="cw-label">Hours / Day</label>
                <input
                  type="number"
                  min="1"
                  max="24"
                  className="cw-input tabular-nums"
                  value={config.hoursPerDay}
                  onChange={(e) =>
                    update('hoursPerDay', Math.min(24, Math.max(1, Number(e.target.value) || 1)))
                  }
                />
              </div>
              <div>
                <label className="cw-label">OS Type</label>
                <select
                  className="cw-input"
                  value={config.os}
                  onChange={(e) => update('os', e.target.value)}
                >
                  <option value="linux">Linux (1.0×)</option>
                  <option value="windows">
                    Windows ({rateCard?.rates?.windowsOsMultiplier || 1.32}×)
                  </option>
                </select>
              </div>
              <div>
                <label className="cw-label">Load Balancers</label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  className="cw-input tabular-nums"
                  value={config.loadBalancers}
                  onChange={(e) => update('loadBalancers', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/40">
            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Storage, Backup & Network
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cw-label">Standard Object (GB)</label>
                <input
                  type="number"
                  min="0"
                  className="cw-input tabular-nums"
                  value={config.storageStandardGb}
                  onChange={(e) => update('storageStandardGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div>
                <label className="cw-label">High-IOPS SSD (GB)</label>
                <input
                  type="number"
                  min="0"
                  className="cw-input tabular-nums"
                  value={config.storageSsdGb}
                  onChange={(e) => update('storageSsdGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div>
                <label className="cw-label">Cold Archive (GB)</label>
                <input
                  type="number"
                  min="0"
                  className="cw-input tabular-nums"
                  value={config.storageArchiveGb}
                  onChange={(e) => update('storageArchiveGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div>
                <label className="cw-label">Automated Backup (GB)</label>
                <input
                  type="number"
                  min="0"
                  className="cw-input tabular-nums"
                  value={config.backupGb}
                  onChange={(e) => update('backupGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div className="col-span-2">
                <label className="cw-label">
                  Outbound Bandwidth Egress (GB/mo — {rateCard?.rates?.freeEgressGbMonth ?? 25} GB free)
                </label>
                <input
                  type="number"
                  min="0"
                  className="cw-input tabular-nums"
                  value={config.bandwidthEgressGb}
                  onChange={(e) => update('bandwidthEgressGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/40">
            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Managed Database & Discounts
            </h4>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="cw-label">DB vCPUs</label>
                <input
                  type="number"
                  min="0"
                  className="cw-input tabular-nums"
                  value={config.dbVcpu}
                  onChange={(e) => update('dbVcpu', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div>
                <label className="cw-label">DB RAM (GB)</label>
                <input
                  type="number"
                  min="0"
                  className="cw-input tabular-nums"
                  value={config.dbRamGb}
                  onChange={(e) => update('dbRamGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div>
                <label className="cw-label">DB Disk (GB)</label>
                <input
                  type="number"
                  min="0"
                  className="cw-input tabular-nums"
                  value={config.dbStorageGb}
                  onChange={(e) => update('dbStorageGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
            </div>

            <div>
              <label className="cw-label">Commitment Plan</label>
              <select
                className="cw-input"
                value={config.pricingModel}
                onChange={(e) => update('pricingModel', e.target.value)}
              >
                <option value="on-demand">On-Demand (0% discount)</option>
                <option value="reserved-1y">
                  1-Year Reserved (-{rateCard?.rates?.reserved1yDiscountPct ?? 28}%)
                </option>
                <option value="reserved-3y">
                  3-Year Reserved (-{rateCard?.rates?.reserved3yDiscountPct ?? 48}%)
                </option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-800 dark:border-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-200">
              <input
                type="checkbox"
                checked={config.applyAcademicDiscount}
                onChange={(e) => update('applyAcademicDiscount', e.target.checked)}
                className="h-4 w-4 rounded border-indigo-300 text-indigo-600"
              />
              <GraduationCap className="h-4 w-4 shrink-0" />
              Apply ABES Academic / Student Discount (-{rateCard?.rates?.academicDiscountPct ?? 15}%)
            </label>
          </div>
        </div>

        {/* Live Output */}
        <div className="xl:col-span-7 space-y-5">
          {estimate && (
            <>
              {/* Cost Total Hero */}
              <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-sky-600 p-6 text-white shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
                      {estimate.rateCardMeta.isSampleRates ? 'Sample Fictional Estimate' : 'Custom Official Estimate'}
                    </div>
                    <div className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                      {fmt(estimate.monthlyTotal)}
                      <span className="text-base font-medium text-indigo-100"> /month</span>
                    </div>
                    <p className="mt-1 text-xs text-indigo-100 tabular-nums">
                      Annual total: <strong>{fmt(estimate.annualTotal)}</strong> • Effective hourly:{' '}
                      <strong>{fmt(estimate.hourlyEffectiveRate, 3)}/hr</strong> • {formatNumber(estimate.monthlyHours, 0)} hrs/mo
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/15 px-4 py-3 text-right backdrop-blur tabular-nums">
                    <div className="text-[11px] font-medium text-indigo-100">Total Discounts</div>
                    <div className="text-xl font-extrabold text-emerald-200">
                      -{fmt(estimate.commitmentSavings + estimate.academicSavings)}
                    </div>
                    <div className="text-[10px] text-indigo-100">
                      from {fmt(estimate.subtotalBeforeCommitment)} list
                    </div>
                  </div>
                </div>
              </div>

              {/* Bar Chart */}
              <div className="cw-card p-5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Monthly Cost Breakdown by Service
                </h3>
                <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                  Calculated directly from active ABES rate card ({estimate.rateCardMeta.label})
                </p>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={estimate.breakdown} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                      <XAxis dataKey="category" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fill: tickColor, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) =>
                          currency === 'INR' ? `₹${Math.round(v * INR_RATE)}` : `$${v}`
                        }
                      />
                      <Tooltip
                        formatter={(v) => [fmt(v), 'Monthly Cost']}
                        contentStyle={{
                          borderRadius: 12,
                          border: `1px solid ${gridColor}`,
                          background: darkMode ? '#0f172a' : '#fff',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="cost" radius={[8, 8, 0, 0]} barSize={38}>
                        {estimate.breakdown.map((entry, idx) => (
                          <Cell key={entry.category} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Itemized Invoice-Style Table */}
              <div className="cw-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Itemized ABES Monthly Quote
                  </h3>
                  <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    {estimate.rateCardMeta.isSampleRates ? '* Sample fictional rates' : 'Custom rates active'}
                  </span>
                </div>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {estimate.breakdown.map((row, idx) => (
                      <tr key={row.category} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-2.5 flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ background: BAR_COLORS[idx % BAR_COLORS.length] }}
                          />
                          {row.category}
                          {row.category === 'Network' && (
                            <span className="text-[11px] text-slate-400">
                              ({estimate.billableEgressGb} GB billable)
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-2.5 text-right font-bold text-slate-900 tabular-nums dark:text-white">
                          {fmt(row.cost)}
                        </td>
                      </tr>
                    ))}
                    {estimate.commitmentSavings > 0 && (
                      <tr className="bg-emerald-50/50 dark:bg-emerald-500/5">
                        <td className="px-5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <span className="inline-flex items-center gap-1">
                            <Check className="h-3.5 w-3.5" /> Commitment Discount ({estimate.commitmentPct}%)
                          </span>
                        </td>
                        <td className="px-5 py-2 text-right text-xs font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
                          -{fmt(estimate.commitmentSavings)}
                        </td>
                      </tr>
                    )}
                    {estimate.academicSavings > 0 && (
                      <tr className="bg-indigo-50/60 dark:bg-indigo-500/10">
                        <td className="px-5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                          <span className="inline-flex items-center gap-1">
                            <GraduationCap className="h-3.5 w-3.5" /> ABES Academic Discount ({estimate.academicDiscountPct}%)
                          </span>
                        </td>
                        <td className="px-5 py-2 text-right text-xs font-bold text-indigo-700 tabular-nums dark:text-indigo-300">
                          -{fmt(estimate.academicSavings)}
                        </td>
                      </tr>
                    )}
                    <tr className="bg-slate-50 dark:bg-slate-800/70">
                      <td className="px-5 py-3 text-sm font-extrabold text-slate-900 dark:text-white">
                        Estimated Monthly Total
                      </td>
                      <td className="px-5 py-3 text-right text-base font-extrabold text-indigo-600 tabular-nums dark:text-indigo-400">
                        {fmt(estimate.monthlyTotal)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Active Rate Snapshot */}
              {rateCard && (
                <div className="cw-card p-4">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      Active Unit Rate Card Snapshot
                    </span>
                    <span className="text-slate-400">
                      Updated {new Date(rateCard.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    {[
                      ['vCPU/hr', `$${rateCard.rates.vcpuPerHour}`],
                      ['RAM GB/hr', `$${rateCard.rates.ramGbPerHour}`],
                      ['Std Storage', `$${rateCard.rates.storageStandardGbMonth}/GB`],
                      ['SSD Storage', `$${rateCard.rates.storageSsdGbMonth}/GB`],
                      ['Egress', `$${rateCard.rates.bandwidthEgressGb}/GB`],
                      ['DB vCPU/hr', `$${rateCard.rates.managedDbVcpuHour}`],
                      ['Backup', `$${rateCard.rates.backupGbMonth}/GB`],
                      ['Load Balancer', `$${rateCard.rates.loadBalancerMonth}/mo`],
                    ].map(([k, v]) => (
                      <div
                        key={k}
                        className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 tabular-nums dark:bg-slate-800/60"
                      >
                        <span className="text-slate-500 dark:text-slate-400">{k}</span>
                        <span className="font-bold text-slate-800 dark:text-slate-100">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
