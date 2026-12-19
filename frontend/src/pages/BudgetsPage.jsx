import React, { useEffect, useState, useCallback } from 'react';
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
import { Plus, Pencil, Trash2, AlertTriangle, CheckCircle2, Wallet } from 'lucide-react';
import { api } from '../api';
import { formatCurrency } from '../utils';
import BudgetModal from '../components/BudgetModal';
import EmptyState from '../components/EmptyState';

export default function BudgetsPage({ refreshKey, darkMode, onDataChanged, notify }) {
  const [budgets, setBudgets] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    api
      .getBudgets()
      .then((res) => {
        setBudgets(res.budgets || []);
        setAlerts(res.alerts || []);
      })
      .catch((err) => notify('error', 'Failed to load budgets', err.message))
      .finally(() => setLoading(false));
  }, [notify]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleSave = async (payload) => {
    if (editing) {
      await api.updateBudget(editing.id, payload);
      notify('success', 'Budget updated', `${payload.name} cap saved.`);
    } else {
      await api.createBudget(payload);
      notify('success', 'Budget created', `${payload.name} is now actively monitored.`);
    }
    onDataChanged();
  };

  const handleDelete = async (b) => {
    if (!window.confirm(`Delete budget "${b.name}"?`)) return;
    try {
      await api.deleteBudget(b.id);
      notify('info', 'Budget deleted', `${b.name} removed.`);
      onDataChanged();
    } catch (err) {
      notify('error', 'Delete failed', err.message);
    }
  };

  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tickColor = darkMode ? '#94a3b8' : '#64748b';

  const chartData = budgets.map((b) => ({
    name: b.name.length > 18 ? `${b.name.slice(0, 17)}…` : b.name,
    Actual: b.currentSpend,
    Forecast: b.forecastedSpend,
    Limit: b.monthlyLimit,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Monthly Budgets & Anomaly Alerts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track live spending limits against your active cloud inventory
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="cw-btn-primary text-xs"
        >
          <Plus className="h-4 w-4" />
          New Budget
        </button>
      </div>

      {/* Active Alerts Feed */}
      {alerts.length > 0 && (
        <div className="space-y-2.5">
          {alerts.map((a) => (
            <div
              key={a.id}
              className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-xs ${
                a.severity === 'critical'
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-500/10 dark:text-rose-200'
                  : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-500/10 dark:text-amber-200'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <span className="font-bold uppercase tracking-wide">{a.severity}: </span>
                <span>{a.message}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Chart */}
      {budgets.length > 0 && (
        <div className="cw-card p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Budget Cap vs Actual & Forecasted Spend
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Automatically recalculated whenever you start, stop, or right-size resources
          </p>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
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
                <Bar dataKey="Actual" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Forecast" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Limit" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Budget Cards Grid */}
      {loading && !budgets.length ? (
        <div className="cw-card p-8 text-center text-sm text-slate-500">Loading budgets...</div>
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No budgets configured"
          description="Create a monthly budget cap to start monitoring cloud spending thresholds."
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
              Create Budget
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {budgets.map((b) => {
            const barColor =
              b.status === 'exceeded'
                ? 'bg-rose-500'
                : b.status === 'warning'
                ? 'bg-amber-500'
                : 'bg-emerald-500';
            const badgeStyle =
              b.status === 'exceeded'
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                : b.status === 'warning'
                ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';

            return (
              <div key={b.id} className="cw-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{b.name}</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Scope: {b.scope} ({b.scopeType}) • {b.resourceCount} active
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${badgeStyle}`}
                    >
                      {b.status === 'healthy' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {b.status}
                    </span>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between tabular-nums">
                    <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      {formatCurrency(b.currentSpend)}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      of {formatCurrency(b.monthlyLimit)}
                    </span>
                  </div>

                  {/* Progress bar with threshold marker */}
                  <div className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${Math.min(100, b.percentUsed)}%` }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-900/50 dark:bg-white/60"
                      style={{ left: `${Math.min(99, b.alertThreshold)}%` }}
                      title={`Alert threshold: ${b.alertThreshold}%`}
                    />
                  </div>

                  <div className="mt-2 flex justify-between text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    <span>{b.percentUsed}% used (alert @ {b.alertThreshold}%)</span>
                    <span className={b.remaining < 0 ? 'font-bold text-rose-500' : ''}>
                      {b.remaining >= 0
                        ? `${formatCurrency(b.remaining)} left`
                        : `${formatCurrency(Math.abs(b.remaining))} over`}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Forecasted end-of-month:{' '}
                    <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                      {formatCurrency(b.forecastedSpend)} ({b.forecastPercent}%)
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Owner: {b.owner}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(b);
                        setModalOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                      aria-label="Edit budget"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(b)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                      aria-label="Delete budget"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <BudgetModal
        open={modalOpen}
        initial={editing}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
