import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Award,
  Bookmark,
  Trash2,
  Leaf,
  FolderOpen,
  RotateCcw,
} from 'lucide-react';
import { api } from '../api';
import { formatCurrency, formatNumber, PROVIDER_META } from '../utils';
import AbesCalculatorSection from '../components/AbesCalculatorSection';

const DEFAULT_CONFIG = {
  vcpu: 4,
  ramGb: 16,
  instances: 2,
  hoursPerDay: 24,
  os: 'linux',
  storageGb: 500,
  storageTier: 'standard',
  dbEngine: 'postgres',
  dbVcpu: 2,
  dbRamGb: 8,
  dbStorageGb: 200,
  egressGb: 250,
  includeK8s: false,
  region: 'us-east',
  pricingModel: 'on-demand',
};

export default function CalculatorPage({ darkMode, notify }) {
  const [mode, setMode] = useState('abes'); // 'abes' | 'multicloud'
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [estimate, setEstimate] = useState(null);
  const [saved, setSaved] = useState([]);
  const [scenarioName, setScenarioName] = useState('');
  const [saving, setSaving] = useState(false);

  // Debounced live API estimation
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      api
        .estimateMultiCloud(config)
        .then((res) => {
          if (active) setEstimate(res);
        })
        .catch((err) => {
          if (active) notify('error', 'Estimation error', err.message);
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [config, notify]);

  useEffect(() => {
    api
      .getSavedEstimates()
      .then((res) => setSaved(res.estimates || []))
      .catch(() => {});
  }, []);

  const update = (key, val) => setConfig((prev) => ({ ...prev, [key]: val }));

  const handleSaveScenario = async (e) => {
    e.preventDefault();
    if (!scenarioName.trim()) {
      notify('error', 'Scenario name required', 'Enter a short name before saving.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.saveEstimate(scenarioName.trim(), config);
      setSaved((prev) => [res.estimate, ...prev]);
      setScenarioName('');
      notify('success', 'Scenario saved', `Saved "${res.estimate.name}" to your workspace.`);
    } catch (err) {
      notify('error', 'Save failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteScenario = async (id) => {
    try {
      await api.deleteSavedEstimate(id);
      setSaved((prev) => prev.filter((s) => s.id !== id));
      notify('info', 'Scenario removed', 'Deleted saved estimate.');
    } catch (err) {
      notify('error', 'Delete failed', err.message);
    }
  };

  const chartData = estimate
    ? ['compute', 'database', 'storage', 'network', 'kubernetes'].map((cat) => {
        const row = { category: cat.charAt(0).toUpperCase() + cat.slice(1) };
        estimate.providers.forEach((p) => {
          row[p.provider] = p.breakdown[cat];
        });
        return row;
      })
    : [];

  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tickColor = darkMode ? '#94a3b8' : '#64748b';

  return (
    <div className="space-y-6">
      {/* Mode Switcher: ABES Fictional Rate Card vs AWS/Azure/GCP Comparison */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setMode('abes')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              mode === 'abes'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            ABES Rate Card (Sample)
          </button>
          <button
            type="button"
            onClick={() => setMode('multicloud')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              mode === 'multicloud'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            AWS vs Azure vs GCP Comparison
          </button>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {mode === 'abes'
            ? 'Configurable fictional rate card persisted in backend'
            : 'Side-by-side public hyperscaler cost & carbon estimate'}
        </span>
      </div>

      {mode === 'abes' ? (
        <AbesCalculatorSection darkMode={darkMode} notify={notify} />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Configurator Panel */}
        <div className="cw-card p-5 xl:col-span-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Architecture Configurator
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compare real-time costs across AWS, Azure & GCP
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfig(DEFAULT_CONFIG)}
              className="cw-btn-secondary py-1.5 px-2.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          {/* Compute */}
          <div className="space-y-3 rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/40">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              1. Compute Fleet
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cw-label">vCPUs / Instance</label>
                <input
                  type="number"
                  min="1"
                  max="128"
                  className="cw-input tabular-nums"
                  value={config.vcpu}
                  onChange={(e) => update('vcpu', Number(e.target.value) || 1)}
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
                  onChange={(e) => update('ramGb', Number(e.target.value) || 1)}
                />
              </div>
              <div>
                <label className="cw-label">Instance Count</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  className="cw-input tabular-nums"
                  value={config.instances}
                  onChange={(e) => update('instances', Number(e.target.value) || 1)}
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
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cw-label">Operating System</label>
                <select
                  className="cw-input"
                  value={config.os}
                  onChange={(e) => update('os', e.target.value)}
                >
                  <option value="linux">Linux</option>
                  <option value="windows">Windows Server</option>
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={config.includeK8s}
                    onChange={(e) => update('includeK8s', e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Managed Kubernetes Control Plane
                </label>
              </div>
            </div>
          </div>

          {/* Database */}
          <div className="space-y-3 rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/40">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              2. Managed Database
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cw-label">Engine</label>
                <select
                  className="cw-input"
                  value={config.dbEngine}
                  onChange={(e) => update('dbEngine', e.target.value)}
                >
                  <option value="postgres">PostgreSQL</option>
                  <option value="mysql">MySQL</option>
                  <option value="sqlserver">SQL Server</option>
                  <option value="mongodb">NoSQL / Document</option>
                </select>
              </div>
              <div>
                <label className="cw-label">DB Storage (GB)</label>
                <input
                  type="number"
                  min="0"
                  max="100000"
                  className="cw-input tabular-nums"
                  value={config.dbStorageGb}
                  onChange={(e) => update('dbStorageGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div>
                <label className="cw-label">DB vCPUs (0 = none)</label>
                <input
                  type="number"
                  min="0"
                  max="128"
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
                  max="1024"
                  className="cw-input tabular-nums"
                  value={config.dbRamGb}
                  onChange={(e) => update('dbRamGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
            </div>
          </div>

          {/* Storage, Network & Commitment */}
          <div className="space-y-3 rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/40">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              3. Storage, Network & Pricing
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cw-label">Object Storage (GB)</label>
                <input
                  type="number"
                  min="0"
                  max="500000"
                  className="cw-input tabular-nums"
                  value={config.storageGb}
                  onChange={(e) => update('storageGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div>
                <label className="cw-label">Storage Tier</label>
                <select
                  className="cw-input"
                  value={config.storageTier}
                  onChange={(e) => update('storageTier', e.target.value)}
                >
                  <option value="standard">Standard / Hot</option>
                  <option value="infrequent">Infrequent / Cool</option>
                  <option value="archive">Archive / Glacier</option>
                </select>
              </div>
              <div>
                <label className="cw-label">Data Egress (GB/mo)</label>
                <input
                  type="number"
                  min="0"
                  max="100000"
                  className="cw-input tabular-nums"
                  value={config.egressGb}
                  onChange={(e) => update('egressGb', Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div>
                <label className="cw-label">Target Region</label>
                <select
                  className="cw-input"
                  value={config.region}
                  onChange={(e) => update('region', e.target.value)}
                >
                  <option value="us-east">US East</option>
                  <option value="us-west">US West (Green)</option>
                  <option value="eu-west">EU West</option>
                  <option value="eu-north">EU North (Green)</option>
                  <option value="ap-south">Asia Pacific (Mumbai)</option>
                  <option value="ap-southeast">Asia Pacific (Singapore)</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="cw-label">Pricing Commitment</label>
                <select
                  className="cw-input"
                  value={config.pricingModel}
                  onChange={(e) => update('pricingModel', e.target.value)}
                >
                  <option value="on-demand">On-Demand (0% discount)</option>
                  <option value="reserved-1y">1-Year Reserved (-32% compute)</option>
                  <option value="reserved-3y">3-Year Reserved (-54% compute)</option>
                  <option value="spot">Spot / Preemptible (-68% compute)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Save Scenario Form */}
          <form onSubmit={handleSaveScenario} className="flex gap-2">
            <input
              type="text"
              className="cw-input flex-1"
              placeholder="Name this scenario (e.g. Production v2)"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
            />
            <button type="submit" disabled={saving} className="cw-btn-primary shrink-0 text-xs">
              <Bookmark className="h-3.5 w-3.5" />
              Save
            </button>
          </form>
        </div>

        {/* Right Comparison & Charts */}
        <div className="xl:col-span-7 space-y-5">
          {/* Best Cloud Callout */}
          {estimate && (
            <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-800/60 dark:from-emerald-500/10 dark:via-teal-500/10 dark:to-sky-500/10">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    Recommended Cloud Provider
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {estimate.recommendation.provider} saves{' '}
                    {formatCurrency(estimate.recommendation.savingsVsHighestMonthly, { decimals: 2 })}
                    /mo ({estimate.recommendation.savingsPercent}%)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Annual savings of{' '}
                    <span className="font-bold">
                      {formatCurrency(estimate.recommendation.savingsVsHighestAnnual)}
                    </span>{' '}
                    vs highest quote • Lowest carbon:{' '}
                    <span className="font-bold">{estimate.recommendation.lowestCarbonProvider}</span>
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Best Monthly Estimate
                </div>
                <div className="text-2xl font-extrabold text-emerald-700 tabular-nums dark:text-emerald-300">
                  {formatCurrency(estimate.recommendation.monthlyTotal, { decimals: 2 })}
                </div>
              </div>
            </div>
          )}

          {/* 3-Cloud Comparison Cards */}
          {estimate && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {estimate.providers.map((p) => {
                const isWinner = p.provider === estimate.recommendation.provider;
                return (
                  <div
                    key={p.provider}
                    className={`cw-card relative p-5 ${
                      isWinner
                        ? 'border-emerald-400 ring-2 ring-emerald-500/20 dark:border-emerald-600'
                        : ''
                    }`}
                  >
                    {isWinner && (
                      <span className="absolute right-3 top-3 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        Best Value
                      </span>
                    )}
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ background: PROVIDER_META[p.provider]?.color }}
                      />
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {p.provider}
                      </span>
                    </div>

                    <div className="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {formatCurrency(p.monthlyTotal, { decimals: 2 })}
                      <span className="text-xs font-medium text-slate-400"> /mo</span>
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      {formatCurrency(p.annualTotal)} / year
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                      {[
                        ['Compute', p.breakdown.compute],
                        ['Database', p.breakdown.database],
                        ['Storage', p.breakdown.storage],
                        ['Network', p.breakdown.network],
                        ['Kubernetes', p.breakdown.kubernetes],
                      ].map(([label, val]) => (
                        <div key={label} className="flex justify-between tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400">{label}</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {formatCurrency(val, { decimals: 2 })}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <Leaf className="h-3.5 w-3.5" />
                        {formatNumber(p.carbonKg, 0)} kg CO₂e
                      </span>
                      {p.discountSavings > 0 && (
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                          -{formatCurrency(p.discountSavings)} disc.
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Breakdown Bar Chart */}
          <div className="cw-card p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Cost Breakdown Comparison
            </h3>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Side-by-side category spend (USD/month)
            </p>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="category" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <Tooltip
                    formatter={(val) => formatCurrency(val, { decimals: 2 })}
                    contentStyle={{
                      borderRadius: 12,
                      border: `1px solid ${gridColor}`,
                      background: darkMode ? '#0f172a' : '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="AWS" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Azure" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="GCP" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Saved Scenarios */}
          <div className="cw-card p-5">
            <h3 className="mb-3 text-base font-bold text-slate-900 dark:text-white">
              Saved Scenarios ({saved.length})
            </h3>
            {saved.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No saved estimates yet. Use the form on the left to save a configuration.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {saved.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white">
                          {item.name}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                            PROVIDER_META[item.bestProvider]?.badge
                          }`}
                        >
                          {item.bestProvider}
                        </span>
                      </div>
                      <div className="mt-1.5 text-lg font-extrabold text-indigo-600 tabular-nums dark:text-indigo-400">
                        {formatCurrency(item.monthlyTotal, { decimals: 2 })}
                        <span className="text-[11px] font-normal text-slate-400"> /mo</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {item.config.instances}× {item.config.vcpu}vCPU/{item.config.ramGb}GB •{' '}
                        {item.config.pricingModel}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfig(item.config);
                          notify('info', 'Loaded scenario', `Loaded "${item.name}".`);
                        }}
                        className="cw-btn-secondary flex-1 py-1.5 text-[11px]"
                      >
                        <FolderOpen className="h-3 w-3" />
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteScenario(item.id)}
                        className="rounded-xl border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:hover:bg-rose-500/15"
                        aria-label="Delete scenario"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
