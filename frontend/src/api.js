const API_BASE = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  return res.json();
}

export const api = {
  health: () => request('/health'),
  catalog: () => request('/catalog'),

  // Dashboard
  getDashboard: ({ provider = 'ALL', range = '12m' } = {}) =>
    request(`/dashboard?provider=${encodeURIComponent(provider)}&range=${encodeURIComponent(range)}`),

  // Resources
  getResources: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    return request(`/resources?${qs.toString()}`);
  },
  createResource: (payload) =>
    request('/resources', { method: 'POST', body: JSON.stringify(payload) }),
  updateResource: (id, payload) =>
    request(`/resources/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleResource: (id) => request(`/resources/${id}/toggle`, { method: 'PATCH' }),
  rightSizeResource: (id) => request(`/resources/${id}/rightsize`, { method: 'POST' }),
  deleteResource: (id) => request(`/resources/${id}`, { method: 'DELETE' }),

  // Calculator
  estimateMultiCloud: (config) =>
    request('/calculator/estimate', { method: 'POST', body: JSON.stringify(config) }),
  getSavedEstimates: () => request('/calculator/saved'),
  saveEstimate: (name, config) =>
    request('/calculator/saved', { method: 'POST', body: JSON.stringify({ name, config }) }),
  deleteSavedEstimate: (id) => request(`/calculator/saved/${id}`, { method: 'DELETE' }),

  // Optimizations
  getOptimizations: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return request(`/optimizations?${qs.toString()}`);
  },
  applyOptimization: (id) => request(`/optimizations/${id}/apply`, { method: 'POST' }),
  dismissOptimization: (id) => request(`/optimizations/${id}/dismiss`, { method: 'POST' }),
  restoreOptimization: (id) => request(`/optimizations/${id}/restore`, { method: 'POST' }),

  // Budgets
  getBudgets: () => request('/budgets'),
  createBudget: (payload) =>
    request('/budgets', { method: 'POST', body: JSON.stringify(payload) }),
  updateBudget: (id, payload) =>
    request(`/budgets/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteBudget: (id) => request(`/budgets/${id}`, { method: 'DELETE' }),

  // What-If Simulator
  simulateWhatIf: (params) =>
    request('/simulator/what-if', { method: 'POST', body: JSON.stringify(params) }),

  // Cloud Service & Deployment Advisor
  getAdvisorRecommendation: (payload) =>
    request('/advisor/recommend', { method: 'POST', body: JSON.stringify(payload) }),
  getAdvisorHistory: () => request('/advisor/history'),
  deleteAdvisorHistory: (id) => request(`/advisor/history/${id}`, { method: 'DELETE' }),

  // ABES Fictional Cloud Rate Card & Calculator
  getAbesRateCard: () => request('/abes/rate-card'),
  updateAbesRateCard: (payload) =>
    request('/abes/rate-card', { method: 'PUT', body: JSON.stringify(payload) }),
  resetAbesRateCard: () => request('/abes/rate-card/reset', { method: 'POST' }),
  estimateAbesCost: (config) =>
    request('/abes/estimate', { method: 'POST', body: JSON.stringify(config) }),

  // 24-Hour Auto-Scaling Simulator
  getAutoScalingPatterns: () => request('/simulator/autoscaling/patterns'),
  simulateAutoScaling: (params) =>
    request('/simulator/autoscaling', { method: 'POST', body: JSON.stringify(params) }),

  // Demo reset
  resetDemo: () => request('/demo/reset', { method: 'POST' }),

  // Download CSV
  exportCsvUrl: () => `${API_BASE}/export/csv`,
};
