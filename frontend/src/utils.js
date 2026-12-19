export function formatCurrency(value, { decimals = 0 } = {}) {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatNumber(value, decimals = 0) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value ?? 0));
}

export const PROVIDER_META = {
  AWS: {
    color: '#f59e0b',
    badge: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25',
    dot: 'bg-amber-500',
  },
  Azure: {
    color: '#0ea5e9',
    badge: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/25',
    dot: 'bg-sky-500',
  },
  GCP: {
    color: '#10b981',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25',
    dot: 'bg-emerald-500',
  },
};

export function getEfficiencyColor(score) {
  if (score >= 75) return 'text-emerald-600 dark:text-emerald-400';
  if (score >= 50) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}

export function getEfficiencyBg(score) {
  if (score >= 75) return 'bg-emerald-500';
  if (score >= 50) return 'bg-amber-500';
  return 'bg-rose-500';
}

export function downloadCsv(url, filename = 'cloudwise-report.csv') {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Client-side preview estimator for instant Add/Edit modal feedback
export function previewResourceMonthlyCost({ provider, service, size, region, storageGb, pricingModel, status }) {
  if (status === 'stopped') return 0;
  const base = { small: 28, medium: 118, large: 238, xlarge: 472, '2xlarge': 920 }[size] || 118;
  const regMult = { 'us-east': 1.0, 'us-west': 1.02, 'eu-west': 1.08, 'eu-north': 1.04, 'ap-south': 0.96, 'ap-southeast': 1.12 }[region] || 1.0;
  const disc = { 'on-demand': 0, 'reserved-1y': 0.32, 'reserved-3y': 0.54, spot: 0.68 }[pricingModel] || 0;
  const pFactor = provider === 'GCP' ? 0.93 : provider === 'Azure' ? 1.01 : 1.0;
  const k8sFee = provider === 'Azure' ? 70 : provider === 'GCP' ? 74 : 73;
  const sGb = Number(storageGb || 0);

  let m = base * pFactor;
  if (service === 'Kubernetes') m = base * 1.45 * pFactor + k8sFee + sGb * 0.08;
  else if (service === 'Database') m = base * 1.55 * pFactor + sGb * (provider === 'GCP' ? 0.095 : 0.115);
  else if (service === 'Storage') m = sGb * (provider === 'AWS' ? 0.023 : 0.0205) * 1.15;
  else if (service === 'Serverless') m = Math.max(18, base * 0.34 * pFactor);
  else if (service === 'Cache') m = base * 0.85 * pFactor;
  else m += sGb * 0.08;

  return Math.round(Math.max(4, m * regMult * (1 - disc)) * 100) / 100;
}
