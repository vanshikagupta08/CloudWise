import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  Play,
  Square,
  Pencil,
  Trash2,
  ArrowDownCircle,
  Download,
  Server,
  Leaf,
  ArrowUpDown,
} from 'lucide-react';
import { api } from '../api';
import {
  formatCurrency,
  formatNumber,
  PROVIDER_META,
  getEfficiencyBg,
  getEfficiencyColor,
  downloadCsv,
} from '../utils';
import ResourceModal from '../components/ResourceModal';
import EmptyState from '../components/EmptyState';

export default function ResourcesPage({ providerFilter, refreshKey, onDataChanged, notify }) {
  const [resources, setResources] = useState([]);
  const [totals, setTotals] = useState({ count: 0, monthlySpend: 0, carbonKg: 0, avgUtil: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [service, setService] = useState('ALL');
  const [environment, setEnvironment] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [sortBy, setSortBy] = useState('monthlyCost');
  const [order, setOrder] = useState('desc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    api
      .getResources({
        provider: providerFilter,
        service,
        environment,
        status,
        search,
        sortBy,
        order,
      })
      .then((res) => {
        setResources(res.resources);
        setTotals(res.totals);
      })
      .catch((err) => notify('error', 'Failed to load resources', err.message))
      .finally(() => setLoading(false));
  }, [providerFilter, service, environment, status, search, sortBy, order, notify]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleSort = (col) => {
    if (sortBy === col) {
      setOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setOrder('desc');
    }
  };

  const handleSave = async (payload) => {
    if (editing) {
      await api.updateResource(editing.id, payload);
      notify('success', 'Resource updated', `${payload.name} recalculated and saved.`);
    } else {
      await api.createResource(payload);
      notify('success', 'Resource provisioned', `${payload.name} added to inventory.`);
    }
    onDataChanged();
  };

  const handleToggle = async (r) => {
    setBusyId(r.id);
    try {
      const res = await api.toggleResource(r.id);
      notify(
        'info',
        res.resource.status === 'running' ? 'Resource started' : 'Resource stopped',
        `${r.name} is now ${res.resource.status}.`
      );
      onDataChanged();
    } catch (err) {
      notify('error', 'Toggle failed', err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRightSize = async (r) => {
    setBusyId(r.id);
    try {
      const res = await api.rightSizeResource(r.id);
      notify(
        'success',
        'Right-sized resource',
        `${r.name}: ${res.previousSize} → ${res.newSize}. Saved ${formatCurrency(res.monthlySavings, { decimals: 2 })}/mo.`
      );
      onDataChanged();
    } catch (err) {
      notify('error', 'Right-size unavailable', err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (r) => {
    if (!window.confirm(`Delete "${r.name}" permanently from your CloudWise inventory?`)) return;
    setBusyId(r.id);
    try {
      await api.deleteResource(r.id);
      notify('success', 'Resource deleted', `${r.name} removed from inventory.`);
      onDataChanged();
    } catch (err) {
      notify('error', 'Delete failed', err.message);
    } finally {
      setBusyId(null);
    }
  };

  const SortHeader = ({ col, label, align = 'left' }) => (
    <th
      onClick={() => handleSort(col)}
      className={`cursor-pointer select-none px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      <span className={`inline-flex items-center gap-1 ${align === 'right' ? 'justify-end' : ''}`}>
        {label}
        <ArrowUpDown className={`h-3 w-3 ${sortBy === col ? 'text-indigo-500' : 'opacity-40'}`} />
      </span>
    </th>
  );

  return (
    <div className="space-y-5">
      {/* Header Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="cw-card px-4 py-3.5">
          <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            Matching Resources
          </div>
          <div className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {totals.count}
          </div>
        </div>
        <div className="cw-card px-4 py-3.5">
          <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            Active Monthly Cost
          </div>
          <div className="mt-1 text-xl font-extrabold text-indigo-600 tabular-nums dark:text-indigo-400">
            {formatCurrency(totals.monthlySpend, { decimals: 2 })}
          </div>
        </div>
        <div className="cw-card px-4 py-3.5">
          <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            Average CPU Util
          </div>
          <div className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {totals.avgUtil}%
          </div>
        </div>
        <div className="cw-card px-4 py-3.5">
          <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            Est. CO₂e Footprint
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            <Leaf className="h-4 w-4" />
            {formatNumber(totals.carbonKg, 0)} kg
          </div>
        </div>
      </div>

      {/* Filters & Actions Toolbar */}
      <div className="cw-card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="cw-input pl-9"
                placeholder="Search name, owner, region, tag..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="cw-input w-auto"
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="ALL">All Services</option>
              <option value="Compute">Compute</option>
              <option value="Kubernetes">Kubernetes</option>
              <option value="Database">Database</option>
              <option value="Storage">Storage</option>
              <option value="Serverless">Serverless</option>
              <option value="Cache">Cache</option>
            </select>

            <select
              className="cw-input w-auto"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
            >
              <option value="ALL">All Envs</option>
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>

            <select
              className="cw-input w-auto"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="ALL">All Status</option>
              <option value="running">Running</option>
              <option value="stopped">Stopped</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadCsv(api.exportCsvUrl())}
              className="cw-btn-secondary text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="cw-btn-primary text-xs"
            >
              <Plus className="h-4 w-4" />
              Add Resource
            </button>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="cw-card overflow-hidden">
        {loading && !resources.length ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading cloud inventory...</div>
        ) : resources.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Server}
              title="No matching resources found"
              description="Try adjusting your search or filters, or provision a new cloud resource."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setModalOpen(true);
                  }}
                  className="cw-btn-primary text-xs"
                >
                  <Plus className="h-4 w-4" />
                  Add First Resource
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/50">
                <tr>
                  <SortHeader col="name" label="Resource" />
                  <SortHeader col="provider" label="Cloud" />
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Tier / Model
                  </th>
                  <SortHeader col="utilization" label="Utilization" />
                  <SortHeader col="efficiencyScore" label="Efficiency" />
                  <SortHeader col="carbonKg" label="Carbon" align="right" />
                  <SortHeader col="monthlyCost" label="Monthly Cost" align="right" />
                  <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {resources.map((r) => {
                  const canRightSize =
                    r.status === 'running' && r.size !== 'small' && r.utilization < 45;
                  return (
                    <tr
                      key={r.id}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              r.status === 'running' ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                            title={r.status}
                          />
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {r.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {r.service} • {r.region} • {r.environment}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
                            PROVIDER_META[r.provider]?.badge
                          }`}
                        >
                          {r.provider}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase">
                          {r.size}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {r.pricingModel} • {formatNumber(r.storageGb)} GB
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="w-28">
                          <div className="mb-1 flex justify-between text-[11px] font-medium tabular-nums">
                            <span className="text-slate-600 dark:text-slate-300">
                              CPU {r.utilization}%
                            </span>
                            {r.status === 'running' && r.utilization <= 15 && (
                              <span className="font-bold text-rose-500">Idle</span>
                            )}
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full ${
                                r.status === 'stopped'
                                  ? 'bg-slate-400'
                                  : r.utilization <= 15
                                  ? 'bg-rose-500'
                                  : r.utilization < 40
                                  ? 'bg-amber-500'
                                  : 'bg-indigo-500'
                              }`}
                              style={{ width: `${Math.min(100, r.utilization)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${getEfficiencyBg(r.efficiencyScore)}`}
                          />
                          <span
                            className={`text-xs font-bold tabular-nums ${getEfficiencyColor(
                              r.efficiencyScore
                            )}`}
                          >
                            {r.efficiencyScore}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right text-xs text-slate-600 tabular-nums dark:text-slate-300">
                        {formatNumber(r.carbonKg, 0)} kg
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                          {formatCurrency(r.monthlyCost, { decimals: 2 })}
                        </span>
                        <div className="text-[10px] text-slate-400">/month</div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          {canRightSize && (
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleRightSize(r)}
                              title="Right-size down one tier"
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                            >
                              <ArrowDownCircle className="h-3.5 w-3.5" />
                              Trim
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleToggle(r)}
                            title={r.status === 'running' ? 'Stop resource' : 'Start resource'}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            {r.status === 'running' ? (
                              <Square className="h-3.5 w-3.5 text-amber-500" />
                            ) : (
                              <Play className="h-3.5 w-3.5 text-emerald-500" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(r);
                              setModalOpen(true);
                            }}
                            title="Edit resource"
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-indigo-300"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleDelete(r)}
                            title="Delete resource"
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ResourceModal
        open={modalOpen}
        initial={editing}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
