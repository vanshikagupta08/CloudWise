import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { loadDb, saveDb, resetDb } from './store.js';
import {
  REGIONS,
  PRICING_MODELS,
  STORAGE_TIERS,
  DB_ENGINES,
  INSTANCE_SIZES,
  PROVIDER_RATES,
  computeResourceCost,
  estimateCarbonKg,
  calculateEfficiencyScore,
  estimateMultiCloud,
  getSmallerSize,
  runWhatIfSimulation,
  round2,
} from './pricingEngine.js';
import { recommendCloudModels } from './advisorEngine.js';
import { DEFAULT_ABES_RATE_CARD, calculateAbesEstimate } from './abesRateCard.js';
import { getAutoScalingPatterns, simulate24HourAutoScaling } from './autoscalingEngine.js';

function cloneDefaultRateCard() {
  return JSON.parse(JSON.stringify(DEFAULT_ABES_RATE_CARD));
}

function ensureRateCard(db) {
  if (!db.abesRateCard || !db.abesRateCard.rates) {
    db.abesRateCard = cloneDefaultRateCard();
    saveDb(db);
  }
  return db.abesRateCard;
}

function ensureAdvisorHistory(db) {
  if (!Array.isArray(db.advisorHistory)) {
    db.advisorHistory = [];
    saveDb(db);
  }
  return db.advisorHistory;
}

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Helper to ensure every resource has up-to-date derived metrics
function hydrateResource(raw) {
  const monthlyCost = computeResourceCost(raw);
  const carbonKg = estimateCarbonKg(monthlyCost, raw.region, raw.provider, raw.service);
  const merged = { ...raw, monthlyCost, carbonKg };
  merged.efficiencyScore = calculateEfficiencyScore(merged);
  return merged;
}

// Helper: recalculate optimization recommendation for a newly created resource if wasteful
function maybeCreateOptimizationForResource(db, resource) {
  if (resource.status !== 'running') return;
  const exists = db.optimizations.some(
    (o) => o.resourceId === resource.id && o.status === 'open'
  );
  if (exists) return;

  if (resource.utilization <= 15 && resource.monthlyCost >= 20) {
    db.optimizations.unshift({
      id: `opt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      resourceId: resource.id,
      resourceName: resource.name,
      provider: resource.provider,
      category: 'Idle Resource',
      title: `Stop idle resource ${resource.name}`,
      description: `Detected only ${resource.utilization}% CPU utilization. Stopping this ${resource.environment} ${resource.service} resource saves $${resource.monthlyCost.toFixed(2)}/mo.`,
      severity: resource.monthlyCost > 150 ? 'high' : 'medium',
      risk: resource.environment === 'production' ? 'medium' : 'low',
      actionType: 'stop',
      estimatedMonthlySavings: resource.monthlyCost,
      carbonSavingsKg: resource.carbonKg,
      status: 'open',
      createdAt: new Date().toISOString(),
    });
  } else if (resource.utilization <= 38 && getSmallerSize(resource.size)) {
    const smaller = getSmallerSize(resource.size);
    const newCost = computeResourceCost({ ...resource, size: smaller });
    const savings = round2(Math.max(0, resource.monthlyCost - newCost));
    if (savings >= 15) {
      db.optimizations.unshift({
        id: `opt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        resourceId: resource.id,
        resourceName: resource.name,
        provider: resource.provider,
        category: 'Right-Sizing',
        title: `Right-size ${resource.name} from ${resource.size} to ${smaller}`,
        description: `Average utilization is ${resource.utilization}%. Moving down one instance tier preserves performance headroom while cutting spend.`,
        severity: savings > 180 ? 'high' : 'medium',
        risk: 'low',
        actionType: 'rightsize',
        targetSize: smaller,
        estimatedMonthlySavings: savings,
        carbonSavingsKg: round2(
          Math.max(0, resource.carbonKg - estimateCarbonKg(newCost, resource.region, resource.provider, resource.service))
        ),
        status: 'open',
        createdAt: new Date().toISOString(),
      });
    }
  }
}

// Compute live budget status from resources
function computeBudgetStatus(budget, resources) {
  const matching = resources.filter((r) => {
    if (r.status !== 'running') return false;
    if (budget.scopeType === 'provider') {
      return budget.scope === 'ALL' || r.provider === budget.scope;
    }
    if (budget.scopeType === 'environment') {
      if (budget.scope === 'non-prod') {
        return r.environment === 'staging' || r.environment === 'development';
      }
      return r.environment === budget.scope;
    }
    return true;
  });

  const currentSpend = round2(matching.reduce((s, r) => s + r.monthlyCost, 0));
  const forecastedSpend = round2(currentSpend * 1.065);
  const percentUsed = budget.monthlyLimit > 0 ? round2((currentSpend / budget.monthlyLimit) * 100) : 0;
  const forecastPercent = budget.monthlyLimit > 0 ? round2((forecastedSpend / budget.monthlyLimit) * 100) : 0;
  const remaining = round2(budget.monthlyLimit - currentSpend);

  let status = 'healthy';
  if (percentUsed >= 100) status = 'exceeded';
  else if (percentUsed >= budget.alertThreshold || forecastPercent >= 100) status = 'warning';

  // Estimate breach day within a 30-day billing cycle
  const dailyRate = currentSpend / 22; // assume day 22 of billing month
  const estimatedBreachDay =
    dailyRate > 0 && remaining > 0 ? Math.min(31, Math.ceil(22 + remaining / dailyRate)) : null;

  return {
    ...budget,
    currentSpend,
    forecastedSpend,
    percentUsed,
    forecastPercent,
    remaining,
    resourceCount: matching.length,
    status,
    estimatedBreachDay: status === 'warning' ? estimatedBreachDay : null,
  };
}

// Zod schemas
const resourceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  provider: z.enum(['AWS', 'Azure', 'GCP']),
  service: z.enum(['Compute', 'Kubernetes', 'Database', 'Storage', 'Serverless', 'Cache']),
  size: z.enum(['small', 'medium', 'large', 'xlarge', '2xlarge']),
  region: z.enum(Object.keys(REGIONS)),
  environment: z.enum(['production', 'staging', 'development']),
  pricingModel: z.enum(['on-demand', 'reserved-1y', 'reserved-3y', 'spot']),
  storageGb: z.coerce.number().min(0).max(500000),
  utilization: z.coerce.number().min(0).max(100),
  memoryUtilization: z.coerce.number().min(0).max(100).optional(),
  status: z.enum(['running', 'stopped']).optional(),
  owner: z.string().trim().min(1).max(60).optional(),
  tags: z.array(z.string().trim().max(30)).max(6).optional(),
});

const calculatorSchema = z.object({
  vcpu: z.coerce.number().min(1).max(256),
  ramGb: z.coerce.number().min(1).max(2048),
  instances: z.coerce.number().min(1).max(200),
  hoursPerDay: z.coerce.number().min(1).max(24),
  os: z.enum(['linux', 'windows']),
  storageGb: z.coerce.number().min(0).max(500000),
  storageTier: z.enum(['standard', 'infrequent', 'archive']),
  dbEngine: z.enum(['postgres', 'mysql', 'sqlserver', 'mongodb']),
  dbVcpu: z.coerce.number().min(0).max(128),
  dbRamGb: z.coerce.number().min(0).max(1024),
  dbStorageGb: z.coerce.number().min(0).max(100000),
  egressGb: z.coerce.number().min(0).max(100000),
  includeK8s: z.boolean().optional().default(false),
  region: z.enum(Object.keys(REGIONS)),
  pricingModel: z.enum(['on-demand', 'reserved-1y', 'reserved-3y', 'spot']),
});

const budgetSchema = z.object({
  name: z.string().trim().min(2).max(80),
  scope: z.string().trim().min(1).max(30),
  scopeType: z.enum(['provider', 'environment']),
  monthlyLimit: z.coerce.number().min(10).max(1000000),
  alertThreshold: z.coerce.number().min(10).max(100),
  owner: z.string().trim().min(1).max(60).optional(),
});

// ---------------------------------------------------------------------------
// Health & Metadata Catalog
// ---------------------------------------------------------------------------
const healthHandler = (req, res) => {
  res.json({
    status: 'ok',
    service: 'CloudWise API',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

app.get('/api/catalog', (req, res) => {
  res.json({
    regions: REGIONS,
    pricingModels: PRICING_MODELS,
    storageTiers: STORAGE_TIERS,
    dbEngines: DB_ENGINES,
    instanceSizes: INSTANCE_SIZES,
    providerTiers: {
      AWS: PROVIDER_RATES.AWS.tierNames,
      Azure: PROVIDER_RATES.Azure.tierNames,
      GCP: PROVIDER_RATES.GCP.tierNames,
    },
  });
});

// ---------------------------------------------------------------------------
// Dashboard Overview
// ---------------------------------------------------------------------------
app.get('/api/dashboard', (req, res) => {
  const db = loadDb();
  const providerFilter = String(req.query.provider || 'ALL');
  const range = String(req.query.range || '12m');

  const allResources = db.resources;
  const resources =
    providerFilter === 'ALL'
      ? allResources
      : allResources.filter((r) => r.provider === providerFilter);

  const runningResources = resources.filter((r) => r.status === 'running');
  const totalMonthlySpend = round2(runningResources.reduce((s, r) => s + r.monthlyCost, 0));
  const totalCarbonKg = round2(runningResources.reduce((s, r) => s + r.carbonKg, 0));
  const avgEfficiency = resources.length
    ? Math.round(resources.reduce((s, r) => s + r.efficiencyScore, 0) / resources.length)
    : 0;

  const openOpts = db.optimizations.filter(
    (o) => o.status === 'open' && (providerFilter === 'ALL' || o.provider === providerFilter)
  );
  const appliedOpts = db.optimizations.filter(
    (o) => o.status === 'applied' && (providerFilter === 'ALL' || o.provider === providerFilter)
  );
  const potentialSavings = round2(
    openOpts.reduce((s, o) => s + Number(o.estimatedMonthlySavings || 0), 0)
  );
  const realizedSavings = round2(
    appliedOpts.reduce((s, o) => s + Number(o.estimatedMonthlySavings || 0), 0)
  );
  const savingsPct =
    totalMonthlySpend > 0
      ? round2(Math.min(100, (potentialSavings / totalMonthlySpend) * 100))
      : 0;

  // Spend by provider (always full breakdown for comparison pie chart)
  const spendByProvider = ['AWS', 'Azure', 'GCP'].map((provider) => {
    const provResources = allResources.filter((r) => r.provider === provider && r.status === 'running');
    const value = round2(provResources.reduce((s, r) => s + r.monthlyCost, 0));
    const carbon = round2(provResources.reduce((s, r) => s + r.carbonKg, 0));
    return {
      provider,
      value,
      carbon,
      count: provResources.length,
    };
  });

  // Spend by service category
  const serviceMap = {};
  runningResources.forEach((r) => {
    if (!serviceMap[r.service]) serviceMap[r.service] = { service: r.service, cost: 0, count: 0, avgUtil: 0 };
    serviceMap[r.service].cost += r.monthlyCost;
    serviceMap[r.service].count += 1;
    serviceMap[r.service].avgUtil += r.utilization;
  });
  const spendByService = Object.values(serviceMap)
    .map((s) => ({
      service: s.service,
      cost: round2(s.cost),
      count: s.count,
      avgUtil: Math.round(s.avgUtil / s.count),
    }))
    .sort((a, b) => b.cost - a.cost);

  // Build time series scaled to live spend
  const sourceSeries =
    range === '7d'
      ? db.costHistoryDaily.slice(-7)
      : range === '30d'
      ? db.costHistoryDaily
      : range === '90d'
      ? db.costHistoryMonthly.slice(-3)
      : db.costHistoryMonthly;

  const baseAnchor = sourceSeries.length ? sourceSeries[sourceSeries.length - 1].actual : 1;
  const providerKey = providerFilter === 'ALL' ? null : providerFilter.toLowerCase();
  const targetNow = range === '7d' || range === '30d' ? totalMonthlySpend / 30 : totalMonthlySpend;

  const trend = sourceSeries.map((pt, idx) => {
    const rawVal = providerKey ? pt[providerKey] : pt.actual;
    const rawAnchor = providerKey ? sourceSeries[sourceSeries.length - 1][providerKey] : baseAnchor;
    const ratio = rawAnchor > 0 ? targetNow / rawAnchor : 1;
    const actual = round2(rawVal * ratio);
    const optimized = round2(Math.max(0, actual - (range === '7d' || range === '30d' ? potentialSavings / 30 : potentialSavings * 0.78)));
    const forecast = round2(actual * (idx === sourceSeries.length - 1 ? 1.04 : 1.0));
    return {
      label: pt.label,
      actual,
      optimized,
      forecast,
      carbonKg: round2(pt.carbonKg * ratio),
    };
  });

  // Add 1 future forecast point for monthly view
  if (range === '12m' || range === '90d') {
    trend.push({
      label: 'Jan+1',
      actual: null,
      optimized: round2(Math.max(0, totalMonthlySpend - potentialSavings * 0.85)),
      forecast: round2(totalMonthlySpend * 1.065),
      carbonKg: round2(totalCarbonKg * 1.04),
    });
  }

  const budgets = db.budgets.map((b) => computeBudgetStatus(b, allResources));
  const alertCount = budgets.filter((b) => b.status !== 'healthy').length;
  const idleCount = runningResources.filter((r) => r.utilization <= 15).length;

  res.json({
    summary: {
      totalMonthlySpend,
      annualRunRate: round2(totalMonthlySpend * 12),
      forecastedMonthlySpend: round2(totalMonthlySpend * 1.065),
      potentialSavings,
      savingsPct,
      realizedSavings,
      totalCarbonKg,
      treesEquivalent: Math.round((totalCarbonKg * 12) / 21.7),
      avgEfficiency,
      totalResources: resources.length,
      runningResources: runningResources.length,
      stoppedResources: resources.length - runningResources.length,
      openOptimizations: openOpts.length,
      alertCount,
      idleCount,
    },
    trend,
    spendByProvider,
    spendByService,
    topOptimizations: [...openOpts]
      .sort((a, b) => b.estimatedMonthlySavings - a.estimatedMonthlySavings)
      .slice(0, 4),
    budgets: budgets.slice(0, 4),
  });
});

// ---------------------------------------------------------------------------
// Cloud Resources CRUD & Actions
// ---------------------------------------------------------------------------
app.get('/api/resources', (req, res) => {
  const db = loadDb();
  const { provider, service, status, environment, search, sortBy = 'monthlyCost', order = 'desc' } = req.query;

  let list = [...db.resources];
  if (provider && provider !== 'ALL') list = list.filter((r) => r.provider === provider);
  if (service && service !== 'ALL') list = list.filter((r) => r.service === service);
  if (status && status !== 'ALL') list = list.filter((r) => r.status === status);
  if (environment && environment !== 'ALL') list = list.filter((r) => r.environment === environment);
  if (search) {
    const q = String(search).toLowerCase();
    list = list.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.owner.toLowerCase().includes(q) ||
        r.region.toLowerCase().includes(q) ||
        (r.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }

  const allowedSorts = ['name', 'monthlyCost', 'utilization', 'efficiencyScore', 'carbonKg', 'provider'];
  const key = allowedSorts.includes(String(sortBy)) ? String(sortBy) : 'monthlyCost';
  const dir = order === 'asc' ? 1 : -1;

  list.sort((a, b) => {
    if (typeof a[key] === 'string') return a[key].localeCompare(b[key]) * dir;
    return ((a[key] ?? 0) - (b[key] ?? 0)) * dir;
  });

  const totals = {
    count: list.length,
    monthlySpend: round2(list.reduce((s, r) => s + r.monthlyCost, 0)),
    carbonKg: round2(list.reduce((s, r) => s + r.carbonKg, 0)),
    avgUtil: list.length ? Math.round(list.reduce((s, r) => s + r.utilization, 0) / list.length) : 0,
  };

  res.json({ resources: list, totals });
});

app.post('/api/resources', (req, res) => {
  const parsed = resourceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid resource payload', details: parsed.error.flatten() });
  }

  const db = loadDb();
  const data = parsed.data;
  const now = new Date().toISOString();
  const resource = hydrateResource({
    id: `res-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    name: data.name,
    provider: data.provider,
    service: data.service,
    size: data.size,
    region: data.region,
    environment: data.environment,
    pricingModel: data.pricingModel,
    storageGb: data.storageGb,
    utilization: data.utilization,
    memoryUtilization: data.memoryUtilization ?? data.utilization,
    status: data.status || 'running',
    owner: data.owner || 'CloudOps Team',
    tags: data.tags && data.tags.length ? data.tags : [data.service.toLowerCase()],
    createdAt: now,
    updatedAt: now,
  });

  db.resources.unshift(resource);
  maybeCreateOptimizationForResource(db, resource);
  saveDb(db);

  res.status(201).json({ resource });
});

app.put('/api/resources/:id', (req, res) => {
  const parsed = resourceSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid update payload', details: parsed.error.flatten() });
  }

  const db = loadDb();
  const idx = db.resources.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Resource not found' });

  const updated = hydrateResource({
    ...db.resources[idx],
    ...parsed.data,
    updatedAt: new Date().toISOString(),
  });
  db.resources[idx] = updated;
  maybeCreateOptimizationForResource(db, updated);
  saveDb(db);

  res.json({ resource: updated });
});

app.patch('/api/resources/:id/toggle', (req, res) => {
  const db = loadDb();
  const idx = db.resources.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Resource not found' });

  const curr = db.resources[idx];
  const nextStatus = curr.status === 'running' ? 'stopped' : 'running';
  const updated = hydrateResource({
    ...curr,
    status: nextStatus,
    utilization: nextStatus === 'stopped' ? 0 : Math.max(18, curr.utilization || 35),
    memoryUtilization: nextStatus === 'stopped' ? 0 : Math.max(22, curr.memoryUtilization || 40),
    updatedAt: new Date().toISOString(),
  });

  db.resources[idx] = updated;
  saveDb(db);
  res.json({ resource: updated });
});

app.post('/api/resources/:id/rightsize', (req, res) => {
  const db = loadDb();
  const idx = db.resources.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Resource not found' });

  const curr = db.resources[idx];
  const smaller = getSmallerSize(curr.size);
  if (!smaller) {
    return res.status(400).json({ error: 'Resource is already at the smallest tier.' });
  }

  const oldCost = curr.monthlyCost;
  const updated = hydrateResource({
    ...curr,
    size: smaller,
    utilization: Math.min(82, Math.round(curr.utilization * 1.65)),
    memoryUtilization: Math.min(84, Math.round((curr.memoryUtilization || curr.utilization) * 1.5)),
    updatedAt: new Date().toISOString(),
  });
  const saved = round2(Math.max(0, oldCost - updated.monthlyCost));
  db.resources[idx] = updated;

  // Mark matching open right-size optimization as applied
  db.optimizations.forEach((opt) => {
    if (opt.resourceId === curr.id && opt.actionType === 'rightsize' && opt.status === 'open') {
      opt.status = 'applied';
      opt.appliedAt = new Date().toISOString();
      opt.estimatedMonthlySavings = saved || opt.estimatedMonthlySavings;
    }
  });

  db.meta.realizedSavingsHistory.unshift({
    date: new Date().toISOString().slice(0, 10),
    title: `Right-sized ${curr.name} (${curr.size} → ${smaller})`,
    provider: curr.provider,
    monthlySavings: saved,
  });

  saveDb(db);
  res.json({ resource: updated, monthlySavings: saved, previousSize: curr.size, newSize: smaller });
});

app.delete('/api/resources/:id', (req, res) => {
  const db = loadDb();
  const idx = db.resources.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Resource not found' });

  const [removed] = db.resources.splice(idx, 1);
  // Remove linked open optimizations
  db.optimizations = db.optimizations.filter((o) => o.resourceId !== removed.id || o.status === 'applied');
  saveDb(db);
  res.json({ deleted: removed });
});

// ---------------------------------------------------------------------------
// Multi-Cloud Cost Calculator & Saved Estimates
// ---------------------------------------------------------------------------
app.post('/api/calculator/estimate', (req, res) => {
  const parsed = calculatorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid calculator inputs', details: parsed.error.flatten() });
  }
  const result = estimateMultiCloud(parsed.data);
  res.json(result);
});

app.get('/api/calculator/saved', (req, res) => {
  const db = loadDb();
  res.json({ estimates: db.savedEstimates });
});

app.post('/api/calculator/saved', (req, res) => {
  const nameSchema = z.object({
    name: z.string().trim().min(2).max(80),
    config: calculatorSchema,
  });
  const parsed = nameSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid saved estimate payload', details: parsed.error.flatten() });
  }

  const db = loadDb();
  const calc = estimateMultiCloud(parsed.data.config);
  const estimate = {
    id: `est-${Date.now().toString(36)}`,
    name: parsed.data.name,
    createdAt: new Date().toISOString(),
    config: parsed.data.config,
    bestProvider: calc.recommendation.provider,
    monthlyTotal: calc.recommendation.monthlyTotal,
  };
  db.savedEstimates.unshift(estimate);
  saveDb(db);
  res.status(201).json({ estimate });
});

app.delete('/api/calculator/saved/:id', (req, res) => {
  const db = loadDb();
  const idx = db.savedEstimates.findIndex((e) => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Saved estimate not found' });
  const [deleted] = db.savedEstimates.splice(idx, 1);
  saveDb(db);
  res.json({ deleted });
});

// ---------------------------------------------------------------------------
// Optimization Recommendations
// ---------------------------------------------------------------------------
app.get('/api/optimizations', (req, res) => {
  const db = loadDb();
  const { status = 'ALL', provider = 'ALL', category = 'ALL' } = req.query;

  const all = db.optimizations;
  const filtered = all.filter((o) => {
    if (status !== 'ALL' && o.status !== status) return false;
    if (provider !== 'ALL' && o.provider !== provider) return false;
    if (category !== 'ALL' && o.category !== category) return false;
    return true;
  });

  const summary = {
    openCount: all.filter((o) => o.status === 'open').length,
    appliedCount: all.filter((o) => o.status === 'applied').length,
    dismissedCount: all.filter((o) => o.status === 'dismissed').length,
    potentialMonthlySavings: round2(
      all.filter((o) => o.status === 'open').reduce((s, o) => s + Number(o.estimatedMonthlySavings || 0), 0)
    ),
    realizedMonthlySavings: round2(
      all.filter((o) => o.status === 'applied').reduce((s, o) => s + Number(o.estimatedMonthlySavings || 0), 0)
    ),
    potentialCarbonSavings: round2(
      all.filter((o) => o.status === 'open').reduce((s, o) => s + Number(o.carbonSavingsKg || 0), 0)
    ),
  };

  res.json({ optimizations: filtered, summary, history: db.meta.realizedSavingsHistory || [] });
});

app.post('/api/optimizations/:id/apply', (req, res) => {
  const db = loadDb();
  const opt = db.optimizations.find((o) => o.id === req.params.id);
  if (!opt) return res.status(404).json({ error: 'Optimization not found' });
  if (opt.status === 'applied') return res.json({ optimization: opt, message: 'Already applied' });

  const rIdx = db.resources.findIndex((r) => r.id === opt.resourceId);
  let actualSavings = opt.estimatedMonthlySavings;
  let updatedResource = null;

  if (rIdx !== -1) {
    const curr = db.resources[rIdx];
    const oldCost = curr.monthlyCost;
    let next = { ...curr, updatedAt: new Date().toISOString() };

    if (opt.actionType === 'stop') {
      next.status = 'stopped';
      next.utilization = 0;
      next.memoryUtilization = 0;
    } else if (opt.actionType === 'rightsize') {
      next.size = opt.targetSize || getSmallerSize(curr.size) || curr.size;
      next.utilization = Math.min(82, Math.round(curr.utilization * 1.65));
      next.memoryUtilization = Math.min(84, Math.round((curr.memoryUtilization || curr.utilization) * 1.5));
    } else if (opt.actionType === 'spot') {
      next.pricingModel = 'spot';
    } else if (opt.actionType === 'reserve') {
      next.pricingModel = 'reserved-1y';
    } else if (opt.actionType === 'storage_tier') {
      next.storageGb = Math.max(100, Math.round(curr.storageGb * 0.58));
    }

    updatedResource = hydrateResource(next);
    db.resources[rIdx] = updatedResource;
    const diff = round2(oldCost - updatedResource.monthlyCost);
    if (diff > 0) actualSavings = diff;
  }

  opt.status = 'applied';
  opt.appliedAt = new Date().toISOString();
  opt.estimatedMonthlySavings = actualSavings;

  db.meta.realizedSavingsHistory.unshift({
    date: new Date().toISOString().slice(0, 10),
    title: opt.title,
    provider: opt.provider,
    monthlySavings: actualSavings,
  });

  saveDb(db);
  res.json({ optimization: opt, resource: updatedResource, monthlySavings: actualSavings });
});

app.post('/api/optimizations/:id/dismiss', (req, res) => {
  const db = loadDb();
  const opt = db.optimizations.find((o) => o.id === req.params.id);
  if (!opt) return res.status(404).json({ error: 'Optimization not found' });
  opt.status = 'dismissed';
  saveDb(db);
  res.json({ optimization: opt });
});

app.post('/api/optimizations/:id/restore', (req, res) => {
  const db = loadDb();
  const opt = db.optimizations.find((o) => o.id === req.params.id);
  if (!opt) return res.status(404).json({ error: 'Optimization not found' });
  opt.status = 'open';
  saveDb(db);
  res.json({ optimization: opt });
});

// ---------------------------------------------------------------------------
// Budgets & Alerts
// ---------------------------------------------------------------------------
app.get('/api/budgets', (req, res) => {
  const db = loadDb();
  const budgets = db.budgets.map((b) => computeBudgetStatus(b, db.resources));
  const alerts = budgets
    .filter((b) => b.status !== 'healthy')
    .map((b) => ({
      id: `alert-${b.id}`,
      budgetId: b.id,
      budgetName: b.name,
      severity: b.status === 'exceeded' ? 'critical' : 'warning',
      message:
        b.status === 'exceeded'
          ? `${b.name} has exceeded its $${b.monthlyLimit.toLocaleString()} limit (${b.percentUsed}% used).`
          : b.percentUsed >= b.alertThreshold
          ? `${b.name} reached ${b.percentUsed}% of monthly budget (threshold ${b.alertThreshold}%).`
          : `${b.name} is forecasted to hit $${b.forecastedSpend.toLocaleString()} (${b.forecastPercent}% of cap).`,
    }));

  res.json({ budgets, alerts });
});

app.post('/api/budgets', (req, res) => {
  const parsed = budgetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid budget payload', details: parsed.error.flatten() });
  }
  const db = loadDb();
  const budget = {
    id: `bud-${Date.now().toString(36)}`,
    ...parsed.data,
    owner: parsed.data.owner || 'FinOps Office',
  };
  db.budgets.push(budget);
  saveDb(db);
  res.status(201).json({ budget: computeBudgetStatus(budget, db.resources) });
});

app.put('/api/budgets/:id', (req, res) => {
  const parsed = budgetSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid budget update', details: parsed.error.flatten() });
  }
  const db = loadDb();
  const idx = db.budgets.findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Budget not found' });
  db.budgets[idx] = { ...db.budgets[idx], ...parsed.data };
  saveDb(db);
  res.json({ budget: computeBudgetStatus(db.budgets[idx], db.resources) });
});

app.delete('/api/budgets/:id', (req, res) => {
  const db = loadDb();
  const idx = db.budgets.findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Budget not found' });
  const [deleted] = db.budgets.splice(idx, 1);
  saveDb(db);
  res.json({ deleted });
});

// ---------------------------------------------------------------------------
// What-If Simulator
// ---------------------------------------------------------------------------
app.post('/api/simulator/what-if', (req, res) => {
  const simSchema = z.object({
    trafficGrowthPct: z.coerce.number().min(-20).max(200).default(25),
    reservedCoveragePct: z.coerce.number().min(0).max(100).default(45),
    spotAdoptionPct: z.coerce.number().min(0).max(80).default(20),
    autoScalingEfficiency: z.coerce.number().min(0).max(50).default(18),
    greenRegionShiftPct: z.coerce.number().min(0).max(100).default(40),
  });
  const parsed = simSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid simulation parameters', details: parsed.error.flatten() });
  }
  const db = loadDb();
  const result = runWhatIfSimulation(db.resources, parsed.data);
  res.json(result);
});

// ---------------------------------------------------------------------------
// 1. Cloud Service & Deployment Model Advisor
// ---------------------------------------------------------------------------
const advisorSchema = z.object({
  projectName: z.string().trim().max(80).optional(),
  workloadType: z.enum([
    'web-app',
    'enterprise-erp',
    'ml-analytics',
    'crm-email',
    'legacy-migration',
    'research-portal',
  ]),
  controlLevel: z.enum(['low', 'medium', 'high']),
  itExpertise: z.enum(['beginner', 'intermediate', 'expert']),
  timeToMarket: z.enum(['urgent', 'fast', 'flexible']),
  customOsNetworking: z.boolean().optional().default(false),
  teamSize: z.enum(['solo', 'small', 'medium', 'large']),
  dataSensitivity: z.enum(['public', 'internal', 'confidential', 'regulated']),
  compliance: z.enum(['none', 'standard', 'strict']),
  existingOnPrem: z.boolean().optional().default(false),
  multiOrgSharing: z.boolean().optional().default(false),
  budgetPredictability: z.enum(['payg', 'balanced', 'capex-owned']),
  trafficVariability: z.enum(['steady', 'variable', 'spiky']),
  saveToHistory: z.boolean().optional().default(false),
});

app.post('/api/advisor/recommend', (req, res) => {
  const parsed = advisorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid advisor inputs', details: parsed.error.flatten() });
  }
  const result = recommendCloudModels(parsed.data);

  if (parsed.data.saveToHistory) {
    const db = loadDb();
    const history = ensureAdvisorHistory(db);
    const entry = {
      id: `adv-${Date.now().toString(36)}`,
      projectName: parsed.data.projectName || 'Untitled Architecture',
      createdAt: new Date().toISOString(),
      serviceModel: result.recommendedService.key,
      serviceScore: result.recommendedService.score,
      deploymentModel: result.recommendedDeployment.key,
      deploymentScore: result.recommendedDeployment.score,
      inputs: result.inputs,
    };
    history.unshift(entry);
    db.advisorHistory = history.slice(0, 20);
    saveDb(db);
    return res.json({ ...result, savedEntry: entry });
  }

  res.json(result);
});

app.get('/api/advisor/history', (req, res) => {
  const db = loadDb();
  const history = ensureAdvisorHistory(db);
  res.json({ history });
});

app.delete('/api/advisor/history/:id', (req, res) => {
  const db = loadDb();
  const history = ensureAdvisorHistory(db);
  const idx = history.findIndex((h) => h.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'History item not found' });
  const [deleted] = history.splice(idx, 1);
  saveDb(db);
  res.json({ deleted });
});

// ---------------------------------------------------------------------------
// 2. Configurable ABES Fictional Cloud Rate Card & Calculator
// ---------------------------------------------------------------------------
const abesRateCardSchema = z.object({
  label: z.string().trim().min(2).max(100).optional(),
  disclaimer: z.string().trim().min(5).max(300).optional(),
  isSampleRates: z.boolean().optional(),
  rates: z.object({
    vcpuPerHour: z.coerce.number().min(0).max(50),
    ramGbPerHour: z.coerce.number().min(0).max(20),
    storageStandardGbMonth: z.coerce.number().min(0).max(10),
    storageSsdGbMonth: z.coerce.number().min(0).max(10),
    storageArchiveGbMonth: z.coerce.number().min(0).max(10),
    bandwidthEgressGb: z.coerce.number().min(0).max(10),
    freeEgressGbMonth: z.coerce.number().min(0).max(10000),
    managedDbVcpuHour: z.coerce.number().min(0).max(50),
    managedDbRamGbHour: z.coerce.number().min(0).max(20),
    managedDbStorageGbMonth: z.coerce.number().min(0).max(10),
    backupGbMonth: z.coerce.number().min(0).max(10),
    loadBalancerMonth: z.coerce.number().min(0).max(1000),
    windowsOsMultiplier: z.coerce.number().min(1).max(5),
    reserved1yDiscountPct: z.coerce.number().min(0).max(90),
    reserved3yDiscountPct: z.coerce.number().min(0).max(90),
    academicDiscountPct: z.coerce.number().min(0).max(90),
  }),
});

const abesEstimateSchema = z.object({
  vcpu: z.coerce.number().min(1).max(256),
  ramGb: z.coerce.number().min(1).max(2048),
  instances: z.coerce.number().min(1).max(200),
  hoursPerDay: z.coerce.number().min(1).max(24),
  os: z.enum(['linux', 'windows']),
  storageStandardGb: z.coerce.number().min(0).max(500000),
  storageSsdGb: z.coerce.number().min(0).max(500000),
  storageArchiveGb: z.coerce.number().min(0).max(500000),
  bandwidthEgressGb: z.coerce.number().min(0).max(100000),
  dbVcpu: z.coerce.number().min(0).max(128),
  dbRamGb: z.coerce.number().min(0).max(1024),
  dbStorageGb: z.coerce.number().min(0).max(100000),
  backupGb: z.coerce.number().min(0).max(500000),
  loadBalancers: z.coerce.number().min(0).max(50),
  pricingModel: z.enum(['on-demand', 'reserved-1y', 'reserved-3y']),
  applyAcademicDiscount: z.boolean().optional().default(true),
});

app.get('/api/abes/rate-card', (req, res) => {
  const db = loadDb();
  const rateCard = ensureRateCard(db);
  res.json({ rateCard });
});

app.put('/api/abes/rate-card', (req, res) => {
  const parsed = abesRateCardSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid ABES rate card values', details: parsed.error.flatten() });
  }
  const db = loadDb();
  const curr = ensureRateCard(db);
  db.abesRateCard = {
    ...curr,
    label: parsed.data.label ?? curr.label,
    disclaimer: parsed.data.disclaimer ?? curr.disclaimer,
    isSampleRates: parsed.data.isSampleRates ?? curr.isSampleRates,
    rates: parsed.data.rates,
    updatedAt: new Date().toISOString(),
  };
  saveDb(db);
  res.json({ rateCard: db.abesRateCard });
});

app.post('/api/abes/rate-card/reset', (req, res) => {
  const db = loadDb();
  db.abesRateCard = cloneDefaultRateCard();
  saveDb(db);
  res.json({ rateCard: db.abesRateCard });
});

app.post('/api/abes/estimate', (req, res) => {
  const parsed = abesEstimateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid ABES calculator inputs', details: parsed.error.flatten() });
  }
  const db = loadDb();
  const rateCard = ensureRateCard(db);
  const estimate = calculateAbesEstimate(rateCard, parsed.data);
  res.json(estimate);
});

// ---------------------------------------------------------------------------
// 3. 24-Hour Auto-Scaling Simulator
// ---------------------------------------------------------------------------
const autoscalingSchema = z
  .object({
    pattern: z.enum(['campus', 'business', 'ecommerce', 'spike', 'night-batch', 'custom']).default('campus'),
    baseWorkload: z.coerce.number().min(10).max(5000).default(150),
    capacityPerInstance: z.coerce.number().min(20).max(2000).default(110),
    initialInstances: z.coerce.number().min(1).max(5).default(2),
    scaleUpThreshold: z.coerce.number().min(50).max(99).default(80),
    scaleDownThreshold: z.coerce.number().min(5).max(50).default(30),
    minInstances: z.coerce.number().min(1).max(5).default(1),
    maxInstances: z.coerce.number().min(1).max(5).default(5),
    hourlyCostPerInstance: z.coerce.number().min(0.01).max(100).default(0.21),
    customHourlyLoad: z.array(z.coerce.number().min(0).max(10000)).length(24).nullable().optional(),
  })
  .refine((d) => d.scaleDownThreshold < d.scaleUpThreshold, {
    message: 'scaleDownThreshold must be less than scaleUpThreshold',
  })
  .refine((d) => d.minInstances <= d.maxInstances, {
    message: 'minInstances must be less than or equal to maxInstances',
  });

app.get('/api/simulator/autoscaling/patterns', (req, res) => {
  res.json({ patterns: getAutoScalingPatterns() });
});

app.post('/api/simulator/autoscaling', (req, res) => {
  const parsed = autoscalingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid auto-scaling parameters', details: parsed.error.flatten() });
  }
  const result = simulate24HourAutoScaling(parsed.data);
  res.json(result);
});

// ---------------------------------------------------------------------------
// Export CSV Report & Demo Reset
// ---------------------------------------------------------------------------
app.get('/api/export/csv', (req, res) => {
  const db = loadDb();
  const headers = [
    'ID', 'Name', 'Provider', 'Service', 'Size', 'Region', 'Environment',
    'PricingModel', 'StorageGB', 'CPUUtil%', 'MemUtil%', 'Status',
    'MonthlyCostUSD', 'CarbonKgCO2e', 'EfficiencyScore', 'Owner',
  ];
  const escapeCsv = (val) => {
    const str = String(val ?? '');
    return str.includes(',') || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const rows = db.resources.map((r) =>
    [
      r.id, r.name, r.provider, r.service, r.size, r.region, r.environment,
      r.pricingModel, r.storageGb, r.utilization, r.memoryUtilization, r.status,
      r.monthlyCost, r.carbonKg, r.efficiencyScore, r.owner,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="cloudwise-report.csv"');
  res.send(csv);
});

app.post('/api/demo/reset', (req, res) => {
  const seeded = resetDb();
  res.json({
    message: 'Demo workspace reset to initial dataset.',
    resourceCount: seeded.resources.length,
    optimizationCount: seeded.optimizations.length,
  });
});

// 404 fallback
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `Unknown endpoint: ${req.originalUrl}` });
});

app.use((err, req, res, _next) => {
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }
  console.error('Server error:', err);
  res.status(err?.status || 500).json({ error: err?.message || 'Internal server error' });
});

app.listen(PORT, () => {
  loadDb();
  console.log(`CloudWise API server listening on http://localhost:${PORT}`);
});
