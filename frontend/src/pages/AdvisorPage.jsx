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
  Compass,
  CheckCircle2,
  AlertCircle,
  Bookmark,
  Trash2,
  Layers,
  Globe2,
  Shield,
  Sparkles,
  RotateCcw,
  FolderOpen,
} from 'lucide-react';
import { api } from '../api';

const DEFAULT_FORM = {
  projectName: '',
  workloadType: 'web-app',
  controlLevel: 'medium',
  itExpertise: 'intermediate',
  timeToMarket: 'fast',
  customOsNetworking: false,
  teamSize: 'small',
  dataSensitivity: 'internal',
  compliance: 'standard',
  existingOnPrem: false,
  multiOrgSharing: false,
  budgetPredictability: 'payg',
  trafficVariability: 'variable',
};

const SCENARIO_PRESETS = [
  {
    label: 'Student SaaS Startup',
    form: {
      ...DEFAULT_FORM,
      projectName: 'Student SaaS Startup',
      workloadType: 'web-app',
      controlLevel: 'medium',
      itExpertise: 'intermediate',
      timeToMarket: 'fast',
      dataSensitivity: 'internal',
      compliance: 'standard',
      budgetPredictability: 'payg',
      trafficVariability: 'spiky',
    },
  },
  {
    label: 'College Email / CRM',
    form: {
      ...DEFAULT_FORM,
      projectName: 'College Email & CRM',
      workloadType: 'crm-email',
      controlLevel: 'low',
      itExpertise: 'beginner',
      timeToMarket: 'urgent',
      dataSensitivity: 'internal',
      compliance: 'none',
      budgetPredictability: 'payg',
    },
  },
  {
    label: 'Banking Core (Private)',
    form: {
      ...DEFAULT_FORM,
      projectName: 'Regulated Core Banking',
      workloadType: 'legacy-migration',
      controlLevel: 'high',
      itExpertise: 'expert',
      timeToMarket: 'flexible',
      customOsNetworking: true,
      teamSize: 'large',
      dataSensitivity: 'regulated',
      compliance: 'strict',
      budgetPredictability: 'capex-owned',
    },
  },
  {
    label: 'Hybrid Enterprise ERP',
    form: {
      ...DEFAULT_FORM,
      projectName: 'Hybrid Enterprise ERP',
      workloadType: 'legacy-migration',
      controlLevel: 'high',
      itExpertise: 'expert',
      timeToMarket: 'flexible',
      customOsNetworking: true,
      dataSensitivity: 'confidential',
      compliance: 'strict',
      existingOnPrem: true,
      budgetPredictability: 'balanced',
    },
  },
  {
    label: 'University Consortium',
    form: {
      ...DEFAULT_FORM,
      projectName: 'Joint Research Portal',
      workloadType: 'research-portal',
      controlLevel: 'medium',
      itExpertise: 'intermediate',
      timeToMarket: 'fast',
      dataSensitivity: 'confidential',
      compliance: 'strict',
      multiOrgSharing: true,
      budgetPredictability: 'balanced',
    },
  },
];

const SERVICE_COLORS = { IaaS: '#f59e0b', PaaS: '#4f46e5', SaaS: '#10b981' };
const DEPLOY_COLORS = { Public: '#0ea5e9', Private: '#6366f1', Hybrid: '#f59e0b', Community: '#10b981' };

export default function AdvisorPage({ darkMode, notify }) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadHistory = useCallback(() => {
    api
      .getAdvisorHistory()
      .then((res) => setHistory(res.history || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Live recommendation update whenever inputs change
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .getAdvisorRecommendation({ ...form, saveToHistory: false })
        .then((res) => {
          if (active) setResult(res);
        })
        .catch((err) => {
          if (active) notify('error', 'Advisor failed', err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form, notify]);

  const update = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const handleSaveConsultation = async () => {
    setSaving(true);
    try {
      const res = await api.getAdvisorRecommendation({
        ...form,
        projectName: form.projectName.trim() || `${form.workloadType} architecture`,
        saveToHistory: true,
      });
      setResult(res);
      loadHistory();
      notify(
        'success',
        'Recommendation saved',
        `Matched ${res.recommendedService.key} + ${res.recommendedDeployment.key}.`
      );
    } catch (err) {
      notify('error', 'Save failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHistory = async (id) => {
    try {
      await api.deleteAdvisorHistory(id);
      setHistory((prev) => prev.filter((h) => h.id !== id));
      notify('info', 'Removed saved consultation', '');
    } catch (err) {
      notify('error', 'Delete failed', err.message);
    }
  };

  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const tickColor = darkMode ? '#94a3b8' : '#64748b';

  return (
    <div className="space-y-6">
      {/* Header & Quick Presets */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Cloud Service & Deployment Model Advisor
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Answer a few architecture questions to get scored recommendations for{' '}
            <strong>IaaS / PaaS / SaaS</strong> and{' '}
            <strong>Public / Private / Hybrid / Community</strong> deployment models.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {SCENARIO_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setForm(p.form)}
              className="cw-btn-secondary py-1.5 px-2.5 text-[11px]"
            >
              <Sparkles className="h-3 w-3 text-indigo-500" />
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Input Questionnaire */}
        <div className="cw-card p-5 xl:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Workload Profile
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setForm(DEFAULT_FORM)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <div>
            <label className="cw-label">Project / Workload Name (optional)</label>
            <input
              type="text"
              className="cw-input"
              placeholder="e.g. ABES Exam Result Portal"
              value={form.projectName}
              onChange={(e) => update('projectName', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="cw-label">Primary Workload Type</label>
              <select
                className="cw-input"
                value={form.workloadType}
                onChange={(e) => update('workloadType', e.target.value)}
              >
                <option value="web-app">Web App / REST API / Microservices</option>
                <option value="crm-email">Email, Productivity, LMS or CRM</option>
                <option value="ml-analytics">AI / ML & Big Data Analytics</option>
                <option value="legacy-migration">Legacy App Lift-and-Shift</option>
                <option value="enterprise-erp">Enterprise ERP / Business Suite</option>
                <option value="research-portal">Academic / Joint Research Portal</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Infrastructure Control</label>
              <select
                className="cw-input"
                value={form.controlLevel}
                onChange={(e) => update('controlLevel', e.target.value)}
              >
                <option value="low">Low (Turnkey)</option>
                <option value="medium">Medium (Code & Data)</option>
                <option value="high">High (Full OS & Network)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">IT / DevOps Expertise</label>
              <select
                className="cw-input"
                value={form.itExpertise}
                onChange={(e) => update('itExpertise', e.target.value)}
              >
                <option value="beginner">Beginner / Minimal Ops</option>
                <option value="intermediate">Intermediate Dev Team</option>
                <option value="expert">Expert SysAdmin / SRE</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Time to Market</label>
              <select
                className="cw-input"
                value={form.timeToMarket}
                onChange={(e) => update('timeToMarket', e.target.value)}
              >
                <option value="urgent">Urgent (Days)</option>
                <option value="fast">Fast (Weeks)</option>
                <option value="flexible">Flexible (Months)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Team Size</label>
              <select
                className="cw-input"
                value={form.teamSize}
                onChange={(e) => update('teamSize', e.target.value)}
              >
                <option value="solo">Solo / Student</option>
                <option value="small">Small (2–10)</option>
                <option value="medium">Medium (11–50)</option>
                <option value="large">Large Enterprise (50+)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Data Sensitivity</label>
              <select
                className="cw-input"
                value={form.dataSensitivity}
                onChange={(e) => update('dataSensitivity', e.target.value)}
              >
                <option value="public">Public / Open Data</option>
                <option value="internal">Internal Business Data</option>
                <option value="confidential">Confidential / PII</option>
                <option value="regulated">Highly Regulated (Health/Bank)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Compliance Level</label>
              <select
                className="cw-input"
                value={form.compliance}
                onChange={(e) => update('compliance', e.target.value)}
              >
                <option value="none">Basic / None</option>
                <option value="standard">Standard (ISO / SOC2)</option>
                <option value="strict">Strict (HIPAA / PCI / Gov)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Budget Model</label>
              <select
                className="cw-input"
                value={form.budgetPredictability}
                onChange={(e) => update('budgetPredictability', e.target.value)}
              >
                <option value="payg">Pay-As-You-Go (OpEx)</option>
                <option value="balanced">Balanced Mix</option>
                <option value="capex-owned">Dedicated / Owned (CapEx)</option>
              </select>
            </div>

            <div>
              <label className="cw-label">Traffic Pattern</label>
              <select
                className="cw-input"
                value={form.trafficVariability}
                onChange={(e) => update('trafficVariability', e.target.value)}
              >
                <option value="steady">Steady & Predictable</option>
                <option value="variable">Variable (Daily cycles)</option>
                <option value="spiky">Highly Spiky / Unpredictable</option>
              </select>
            </div>
          </div>

          {/* Toggle Checkboxes */}
          <div className="space-y-2.5 rounded-xl bg-slate-50/80 p-3.5 dark:bg-slate-800/40">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs">
              <input
                type="checkbox"
                checked={form.customOsNetworking}
                onChange={(e) => update('customOsNetworking', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                <strong className="text-slate-800 dark:text-slate-100">
                  Custom OS / Kernel / Firewall Rules
                </strong>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Requires root access or custom virtual networking appliances.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs">
              <input
                type="checkbox"
                checked={form.existingOnPrem}
                onChange={(e) => update('existingOnPrem', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                <strong className="text-slate-800 dark:text-slate-100">
                  Must Integrate With Existing On-Premises Servers
                </strong>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Keep legacy local databases or hardware connected to cloud.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs">
              <input
                type="checkbox"
                checked={form.multiOrgSharing}
                onChange={(e) => update('multiOrgSharing', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                <strong className="text-slate-800 dark:text-slate-100">
                  Shared Across Multiple Partner Organizations
                </strong>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  E.g., consortium of colleges, hospitals, or government agencies.
                </span>
              </span>
            </label>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveConsultation}
            className="cw-btn-primary w-full"
          >
            <Bookmark className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Recommendation to History'}
          </button>
        </div>

        {/* Recommendations & Explanations */}
        <div className="xl:col-span-7 space-y-5">
          {result && (
            <>
              {/* Hero Summary Recommendation */}
              <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-emerald-600 p-5 text-white shadow-soft">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-100">
                  <Sparkles className="h-3.5 w-3.5" />
                  Recommended Cloud Architecture
                  {loading && <span className="ml-2 opacity-75">updating...</span>}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-lg font-extrabold backdrop-blur">
                    <Layers className="h-5 w-5" />
                    {result.recommendedService.key}
                    <span className="rounded-full bg-white/25 px-2 py-0.5 text-xs">
                      {result.recommendedService.score}% fit
                    </span>
                  </span>
                  <span className="text-xl font-light opacity-75">+</span>
                  <span className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-lg font-extrabold backdrop-blur">
                    <Globe2 className="h-5 w-5" />
                    {result.recommendedDeployment.name}
                    <span className="rounded-full bg-white/25 px-2 py-0.5 text-xs">
                      {result.recommendedDeployment.score}% fit
                    </span>
                  </span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-indigo-50">{result.summary}</p>
              </div>

              {/* Score Comparison Charts */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="cw-card p-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Service Model Match Score
                  </h3>
                  <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
                    IaaS vs PaaS vs SaaS fit (%)
                  </p>
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={result.serviceRankings} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                        <XAxis dataKey="key" tick={{ fill: tickColor, fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          formatter={(v) => [`${v}% match`, 'Score']}
                          contentStyle={{
                            borderRadius: 12,
                            border: `1px solid ${gridColor}`,
                            background: darkMode ? '#0f172a' : '#fff',
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="score" radius={[8, 8, 0, 0]} barSize={38}>
                          {result.serviceRankings.map((entry) => (
                            <Cell key={entry.key} fill={SERVICE_COLORS[entry.key] || '#6366f1'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="cw-card p-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Deployment Model Match Score
                  </h3>
                  <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
                    Public, Private, Hybrid & Community fit (%)
                  </p>
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={result.deploymentRankings} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                        <XAxis dataKey="key" tick={{ fill: tickColor, fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          formatter={(v) => [`${v}% match`, 'Score']}
                          contentStyle={{
                            borderRadius: 12,
                            border: `1px solid ${gridColor}`,
                            background: darkMode ? '#0f172a' : '#fff',
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="score" radius={[8, 8, 0, 0]} barSize={32}>
                          {result.deploymentRankings.map((entry) => (
                            <Cell key={entry.key} fill={DEPLOY_COLORS[entry.key] || '#0ea5e9'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Detailed Explanation Cards */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Winning Service Model */}
                <div className="cw-card p-5 space-y-3 border-indigo-200 dark:border-indigo-800/70">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Top Service Model
                      </span>
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {result.recommendedService.fullName}
                      </h3>
                    </div>
                    <span className="rounded-xl bg-indigo-50 px-2.5 py-1 text-sm font-extrabold text-indigo-700 tabular-nums dark:bg-indigo-500/15 dark:text-indigo-300">
                      {result.recommendedService.score}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {result.recommendedService.tagline}
                  </p>

                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1.5">
                      Why it fits your inputs
                    </div>
                    <ul className="space-y-1.5">
                      {result.recommendedService.reasons.map((r, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100 mb-1">
                      <Shield className="h-3.5 w-3.5 text-indigo-500" />
                      Shared Responsibility
                    </div>
                    {result.recommendedService.responsibility}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {result.recommendedService.examples.map((ex) => (
                      <span
                        key={ex}
                        className="rounded-lg bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      >
                        {ex}
                      </span>
                    ))}
                  </div>

                  <div className="border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <strong className="text-amber-600 dark:text-amber-400">Watch out for:</strong>{' '}
                    {result.recommendedService.cons.join(' • ')}
                  </div>
                </div>

                {/* Winning Deployment Model */}
                <div className="cw-card p-5 space-y-3 border-emerald-200 dark:border-emerald-800/70">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Top Deployment Model
                      </span>
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {result.recommendedDeployment.name}
                      </h3>
                    </div>
                    <span className="rounded-xl bg-emerald-50 px-2.5 py-1 text-sm font-extrabold text-emerald-700 tabular-nums dark:bg-emerald-500/15 dark:text-emerald-300">
                      {result.recommendedDeployment.score}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {result.recommendedDeployment.tagline}
                  </p>

                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1.5">
                      Why it fits your inputs
                    </div>
                    <ul className="space-y-1.5">
                      {result.recommendedDeployment.reasons.map((r, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100 mb-1">
                      <AlertCircle className="h-3.5 w-3.5 text-emerald-500" />
                      Best Suited For
                    </div>
                    {result.recommendedDeployment.bestFor}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {result.recommendedDeployment.examples.map((ex) => (
                      <span
                        key={ex}
                        className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      >
                        {ex}
                      </span>
                    ))}
                  </div>

                  <div className="border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <strong className="text-amber-600 dark:text-amber-400">Trade-offs:</strong>{' '}
                    {result.recommendedDeployment.cons.join(' • ')}
                  </div>
                </div>
              </div>

              {/* Saved Advisor History */}
              {history.length > 0 && (
                <div className="cw-card p-5">
                  <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                    Saved Advisor Consultations ({history.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {history.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-900 dark:text-white">
                            {h.projectName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">
                              {h.serviceModel} ({h.serviceScore}%)
                            </span>{' '}
                            +{' '}
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {h.deploymentModel} ({h.deploymentScore}%)
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setForm({ ...h.inputs, projectName: h.projectName })}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-indigo-600 dark:hover:bg-slate-700"
                            title="Load inputs"
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteHistory(h.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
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
