import React, { useEffect, useState } from 'react';
import { X, Save, Sparkles } from 'lucide-react';
import { formatCurrency, previewResourceMonthlyCost } from '../utils';

const EMPTY = {
  name: '',
  provider: 'AWS',
  service: 'Compute',
  size: 'medium',
  region: 'us-east',
  environment: 'production',
  pricingModel: 'on-demand',
  storageGb: 100,
  utilization: 35,
  memoryUtilization: 42,
  status: 'running',
  owner: 'Platform Team',
  tags: '',
};

export default function ResourceModal({ open, initial, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        name: initial.name || '',
        provider: initial.provider || 'AWS',
        service: initial.service || 'Compute',
        size: initial.size || 'medium',
        region: initial.region || 'us-east',
        environment: initial.environment || 'production',
        pricingModel: initial.pricingModel || 'on-demand',
        storageGb: initial.storageGb ?? 100,
        utilization: initial.utilization ?? 35,
        memoryUtilization: initial.memoryUtilization ?? 40,
        status: initial.status || 'running',
        owner: initial.owner || 'Platform Team',
        tags: (initial.tags || []).join(', '),
      });
    } else {
      setForm(EMPTY);
    }
    setError('');
  }, [open, initial]);

  if (!open) return null;

  const estimatedCost = previewResourceMonthlyCost(form);

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || form.name.trim().length < 2) {
      setError('Resource name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        storageGb: Number(form.storageGb),
        utilization: Number(form.utilization),
        memoryUtilization: Number(form.memoryUtilization),
        tags: form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 6),
      };
      await onSave(payload);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save resource.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {initial ? 'Edit Cloud Resource' : 'Provision New Cloud Resource'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cost, carbon footprint, and right-sizing recommendations auto-compute on save.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[80vh] overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Live cost preview banner */}
          <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-indigo-50 to-sky-50 px-4 py-3 dark:from-indigo-500/15 dark:to-sky-500/10">
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-800 dark:text-indigo-200">
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
              <span>Estimated Monthly Cost</span>
            </div>
            <div className="text-lg font-extrabold text-indigo-700 tabular-nums dark:text-indigo-300">
              {formatCurrency(estimatedCost, { decimals: 2 })}
              <span className="text-xs font-medium text-indigo-600/70 dark:text-indigo-300/70"> /mo</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="cw-label">Resource Name</label>
              <input
                type="text"
                className="cw-input"
                placeholder="e.g. prod-recommendations-api"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                required
              />
            </div>

            <div>
              <label className="cw-label">Cloud Provider</label>
              <select
                className="cw-input"
                value={form.provider}
                onChange={(e) => handleChange('provider', e.target.value)}
              >
                <option value="AWS">AWS</option>
                <option value="Azure">Azure</option>
                <option value="GCP">GCP</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Service Category</label>
              <select
                className="cw-input"
                value={form.service}
                onChange={(e) => handleChange('service', e.target.value)}
              >
                <option value="Compute">Compute (EC2 / VM / GCE)</option>
                <option value="Kubernetes">Kubernetes (EKS / AKS / GKE)</option>
                <option value="Database">Database (RDS / SQL / Cloud SQL)</option>
                <option value="Storage">Storage (S3 / Blob / GCS)</option>
                <option value="Serverless">Serverless (Lambda / Functions)</option>
                <option value="Cache">Cache (Redis / Memorystore)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Instance Tier</label>
              <select
                className="cw-input"
                value={form.size}
                onChange={(e) => handleChange('size', e.target.value)}
              >
                <option value="small">Small (2 vCPU / 4 GB)</option>
                <option value="medium">Medium (4 vCPU / 16 GB)</option>
                <option value="large">Large (8 vCPU / 32 GB)</option>
                <option value="xlarge">XLarge (16 vCPU / 64 GB)</option>
                <option value="2xlarge">2XLarge (32 vCPU / 128 GB)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Region</label>
              <select
                className="cw-input"
                value={form.region}
                onChange={(e) => handleChange('region', e.target.value)}
              >
                <option value="us-east">US East (Virginia / Iowa)</option>
                <option value="us-west">US West (Oregon — Renewable)</option>
                <option value="eu-west">EU West (Ireland / Frankfurt)</option>
                <option value="eu-north">EU North (Stockholm — Renewable)</option>
                <option value="ap-south">Asia Pacific (Mumbai)</option>
                <option value="ap-southeast">Asia Pacific (Singapore)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Environment</label>
              <select
                className="cw-input"
                value={form.environment}
                onChange={(e) => handleChange('environment', e.target.value)}
              >
                <option value="production">Production</option>
                <option value="staging">Staging</option>
                <option value="development">Development</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Pricing Model</label>
              <select
                className="cw-input"
                value={form.pricingModel}
                onChange={(e) => handleChange('pricingModel', e.target.value)}
              >
                <option value="on-demand">On-Demand</option>
                <option value="reserved-1y">1-Yr Reserved (-32%)</option>
                <option value="reserved-3y">3-Yr Reserved (-54%)</option>
                <option value="spot">Spot / Preemptible (-68%)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Storage (GB)</label>
              <input
                type="number"
                min="0"
                max="500000"
                className="cw-input tabular-nums"
                value={form.storageGb}
                onChange={(e) => handleChange('storageGb', e.target.value)}
              />
            </div>

            <div>
              <label className="cw-label">Owner / Team</label>
              <input
                type="text"
                className="cw-input"
                value={form.owner}
                onChange={(e) => handleChange('owner', e.target.value)}
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="cw-label">Avg CPU Utilization</label>
                <span className="text-xs font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                  {form.utilization}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                className="cw-slider w-full"
                value={form.utilization}
                onChange={(e) => handleChange('utilization', Number(e.target.value))}
              />
              {form.utilization <= 15 && form.status === 'running' && (
                <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  Low CPU will auto-generate an Idle Resource optimization alert.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="cw-label">Avg Memory Utilization</label>
                <span className="text-xs font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                  {form.memoryUtilization}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                className="cw-slider w-full"
                value={form.memoryUtilization}
                onChange={(e) => handleChange('memoryUtilization', Number(e.target.value))}
              />
            </div>

            <div>
              <label className="cw-label">Status</label>
              <select
                className="cw-input"
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
              >
                <option value="running">Running</option>
                <option value="stopped">Stopped</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Tags (comma separated)</label>
              <input
                type="text"
                className="cw-input"
                placeholder="api, core, hackathon"
                value={form.tags}
                onChange={(e) => handleChange('tags', e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button type="button" onClick={onClose} className="cw-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="cw-btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : initial ? 'Save Changes' : 'Create Resource'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
