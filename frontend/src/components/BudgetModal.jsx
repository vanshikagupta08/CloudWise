import React, { useEffect, useState } from 'react';
import { X, Save } from 'lucide-react';

const EMPTY = {
  name: '',
  scopeType: 'provider',
  scope: 'AWS',
  monthlyLimit: 1500,
  alertThreshold: 80,
  owner: 'FinOps Office',
};

export default function BudgetModal({ open, initial, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(
      initial
        ? {
            name: initial.name,
            scopeType: initial.scopeType,
            scope: initial.scope,
            monthlyLimit: initial.monthlyLimit,
            alertThreshold: initial.alertThreshold,
            owner: initial.owner || 'FinOps Office',
          }
        : EMPTY
    );
    setError('');
  }, [open, initial]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Please enter a budget name.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        ...form,
        name: form.name.trim(),
        monthlyLimit: Number(form.monthlyLimit),
        alertThreshold: Number(form.alertThreshold),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save budget.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {initial ? 'Edit Monthly Budget' : 'Create Monthly Budget'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="cw-label">Budget Name</label>
            <input
              type="text"
              className="cw-input"
              placeholder="e.g. Q1 Hackathon Sandbox Cap"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cw-label">Scope Type</label>
              <select
                className="cw-input"
                value={form.scopeType}
                onChange={(e) => {
                  const st = e.target.value;
                  setForm({
                    ...form,
                    scopeType: st,
                    scope: st === 'provider' ? 'ALL' : 'production',
                  });
                }}
              >
                <option value="provider">By Cloud Provider</option>
                <option value="environment">By Environment</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Target Scope</label>
              {form.scopeType === 'provider' ? (
                <select
                  className="cw-input"
                  value={form.scope}
                  onChange={(e) => setForm({ ...form, scope: e.target.value })}
                >
                  <option value="ALL">All Clouds</option>
                  <option value="AWS">AWS</option>
                  <option value="Azure">Azure</option>
                  <option value="GCP">GCP</option>
                </select>
              ) : (
                <select
                  className="cw-input"
                  value={form.scope}
                  onChange={(e) => setForm({ ...form, scope: e.target.value })}
                >
                  <option value="production">Production</option>
                  <option value="staging">Staging</option>
                  <option value="development">Development</option>
                  <option value="non-prod">All Non-Prod</option>
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cw-label">Monthly Limit (USD)</label>
              <input
                type="number"
                min="10"
                step="10"
                className="cw-input tabular-nums"
                value={form.monthlyLimit}
                onChange={(e) => setForm({ ...form, monthlyLimit: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="cw-label">Alert Threshold (%)</label>
              <input
                type="number"
                min="10"
                max="100"
                className="cw-input tabular-nums"
                value={form.alertThreshold}
                onChange={(e) => setForm({ ...form, alertThreshold: e.target.value })}
                required
              />
            </div>
          </div>

          <div>
            <label className="cw-label">Owner / Team</label>
            <input
              type="text"
              className="cw-input"
              value={form.owner}
              onChange={(e) => setForm({ ...form, owner: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={onClose} className="cw-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="cw-btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : initial ? 'Update Budget' : 'Create Budget'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
