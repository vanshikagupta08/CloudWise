// Multi-cloud pricing catalog & carbon intensity model for CloudWise
// Rates are representative USD/month or USD/hour baselines for realistic FinOps estimation.

export const PROVIDERS = ['AWS', 'Azure', 'GCP'];

export const REGIONS = {
  'us-east': { label: 'US East (Virginia / Iowa)', multiplier: 1.0, carbonIntensity: 380, renewable: false },
  'us-west': { label: 'US West (Oregon)', multiplier: 1.02, carbonIntensity: 115, renewable: true },
  'eu-west': { label: 'EU West (Ireland / Frankfurt)', multiplier: 1.08, carbonIntensity: 240, renewable: false },
  'eu-north': { label: 'EU North (Stockholm / Finland)', multiplier: 1.04, carbonIntensity: 48, renewable: true },
  'ap-south': { label: 'Asia Pacific (Mumbai)', multiplier: 0.96, carbonIntensity: 690, renewable: false },
  'ap-southeast': { label: 'Asia Pacific (Singapore)', multiplier: 1.12, carbonIntensity: 410, renewable: false },
};

export const PRICING_MODELS = {
  'on-demand': { label: 'On-Demand', discount: 0 },
  'reserved-1y': { label: '1-Yr Reserved', discount: 0.32 },
  'reserved-3y': { label: '3-Yr Reserved', discount: 0.54 },
  spot: { label: 'Spot / Preemptible', discount: 0.68 },
};

export const STORAGE_TIERS = {
  standard: { label: 'Standard / Hot', AWS: 0.023, Azure: 0.0208, GCP: 0.020 },
  infrequent: { label: 'Infrequent / Cool', AWS: 0.0125, Azure: 0.010, GCP: 0.010 },
  archive: { label: 'Archive / Glacier', AWS: 0.004, Azure: 0.002, GCP: 0.004 },
};

export const DB_ENGINES = {
  postgres: { label: 'PostgreSQL', AWS: 1.0, Azure: 1.02, GCP: 0.98 },
  mysql: { label: 'MySQL', AWS: 0.95, Azure: 0.97, GCP: 0.94 },
  sqlserver: { label: 'SQL Server', AWS: 1.65, Azure: 1.42, GCP: 1.58 },
  mongodb: { label: 'Document / NoSQL', AWS: 1.18, Azure: 1.12, GCP: 1.10 },
};

// Base per-unit monthly rates for continuous 730 hrs/month compute
export const PROVIDER_RATES = {
  AWS: {
    vcpuHour: 0.0416,
    ramGbHour: 0.0052,
    osWindowsFactor: 1.42,
    dbVcpuHour: 0.069,
    dbRamGbHour: 0.011,
    dbStorageGbMonth: 0.115,
    egressGb: 0.09,
    managedK8sFee: 73,
    regionCarbonBonus: 1.0,
    tierNames: {
      small: 't3.small',
      medium: 'm6i.large',
      large: 'm6i.xlarge',
      xlarge: 'm6i.2xlarge',
      '2xlarge': 'c6i.4xlarge',
    },
  },
  Azure: {
    vcpuHour: 0.0432,
    ramGbHour: 0.0049,
    osWindowsFactor: 1.24, // Hybrid benefit friendly
    dbVcpuHour: 0.066,
    dbRamGbHour: 0.0105,
    dbStorageGbMonth: 0.110,
    egressGb: 0.087,
    managedK8sFee: 70,
    regionCarbonBonus: 0.96,
    tierNames: {
      small: 'B2s',
      medium: 'D2s_v5',
      large: 'D4s_v5',
      xlarge: 'D8s_v5',
      '2xlarge': 'F16s_v2',
    },
  },
  GCP: {
    vcpuHour: 0.0365,
    ramGbHour: 0.0048,
    osWindowsFactor: 1.48,
    dbVcpuHour: 0.062,
    dbRamGbHour: 0.0102,
    dbStorageGbMonth: 0.095,
    egressGb: 0.085,
    managedK8sFee: 74,
    regionCarbonBonus: 0.84, // Higher renewable matching baseline
    tierNames: {
      small: 'e2-small',
      medium: 'n2-standard-2',
      large: 'n2-standard-4',
      xlarge: 'n2-standard-8',
      '2xlarge': 'c2-standard-16',
    },
  },
};

export const INSTANCE_SIZES = {
  small: { vcpu: 2, ramGb: 4, monthlyBase: 28 },
  medium: { vcpu: 4, ramGb: 16, monthlyBase: 118 },
  large: { vcpu: 8, ramGb: 32, monthlyBase: 238 },
  xlarge: { vcpu: 16, ramGb: 64, monthlyBase: 472 },
  '2xlarge': { vcpu: 32, ramGb: 128, monthlyBase: 920 },
};

const SIZE_ORDER = ['small', 'medium', 'large', 'xlarge', '2xlarge'];

export function round2(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

export function estimateCarbonKg(monthlyCost, regionKey = 'us-east', provider = 'AWS', service = 'Compute') {
  const region = REGIONS[regionKey] || REGIONS['us-east'];
  const providerInfo = PROVIDER_RATES[provider] || PROVIDER_RATES.AWS;
  // Rough heuristic: kWh proxy scaled from resource spend and service intensity
  const serviceFactor = {
    Compute: 1.0,
    Kubernetes: 1.15,
    Database: 0.9,
    Storage: 0.28,
    Serverless: 0.45,
    Cache: 0.65,
  }[service] || 0.85;
  const estimatedKwh = monthlyCost * 2.15 * serviceFactor;
  return round2((estimatedKwh * region.carbonIntensity * providerInfo.regionCarbonBonus) / 1000);
}

export function computeResourceCost({
  provider = 'AWS',
  service = 'Compute',
  size = 'medium',
  region = 'us-east',
  storageGb = 100,
  pricingModel = 'on-demand',
  status = 'running',
}) {
  if (status === 'stopped') return 0;
  const p = PROVIDER_RATES[provider] || PROVIDER_RATES.AWS;
  const r = REGIONS[region] || REGIONS['us-east'];
  const m = PRICING_MODELS[pricingModel] || PRICING_MODELS['on-demand'];
  const sz = INSTANCE_SIZES[size] || INSTANCE_SIZES.medium;

  const providerFactor = provider === 'GCP' ? 0.93 : provider === 'Azure' ? 1.01 : 1.0;

  let monthly = 0;
  if (service === 'Compute') {
    monthly = sz.monthlyBase * providerFactor;
  } else if (service === 'Kubernetes') {
    monthly = sz.monthlyBase * 1.45 * providerFactor + p.managedK8sFee;
  } else if (service === 'Database') {
    monthly = sz.monthlyBase * 1.55 * providerFactor + storageGb * p.dbStorageGbMonth;
  } else if (service === 'Storage') {
    monthly = storageGb * STORAGE_TIERS.standard[provider] * 1.15;
  } else if (service === 'Serverless') {
    monthly = Math.max(18, sz.monthlyBase * 0.34 * providerFactor);
  } else if (service === 'Cache') {
    monthly = sz.monthlyBase * 0.85 * providerFactor;
  } else {
    monthly = sz.monthlyBase * providerFactor;
  }

  // Add attached block storage for non-storage/db services
  if (service === 'Compute' || service === 'Kubernetes') {
    monthly += storageGb * 0.08;
  }

  monthly = monthly * r.multiplier * (1 - m.discount);
  return round2(Math.max(4, monthly));
}

export function getSmallerSize(size) {
  const idx = SIZE_ORDER.indexOf(size);
  if (idx <= 0) return null;
  return SIZE_ORDER[idx - 1];
}

export function calculateEfficiencyScore(resource) {
  if (resource.status === 'stopped') return 95;
  const util = Math.max(0, Math.min(100, Number(resource.utilization ?? 50)));
  const mem = Math.max(0, Math.min(100, Number(resource.memoryUtilization ?? util)));
  const avg = (util * 0.6 + mem * 0.4);
  const regionBonus = REGIONS[resource.region]?.renewable ? 6 : 0;
  const commitmentBonus = resource.pricingModel && resource.pricingModel !== 'on-demand' ? 8 : 0;

  let score;
  if (avg >= 45 && avg <= 78) {
    score = 84 + Math.round(((avg - 45) / 33) * 10);
  } else if (avg < 45) {
    score = Math.round(25 + (avg / 45) * 58);
  } else {
    // Over-provisioned / risk of saturation
    score = Math.round(84 - ((avg - 78) / 22) * 28);
  }
  return Math.max(12, Math.min(99, score + regionBonus + commitmentBonus));
}

export function estimateMultiCloud(input) {
  const {
    vcpu = 4,
    ramGb = 16,
    instances = 2,
    hoursPerDay = 24,
    os = 'linux',
    storageGb = 500,
    storageTier = 'standard',
    dbEngine = 'postgres',
    dbVcpu = 2,
    dbRamGb = 8,
    dbStorageGb = 200,
    egressGb = 250,
    includeK8s = false,
    region = 'us-east',
    pricingModel = 'on-demand',
  } = input;

  const regionObj = REGIONS[region] || REGIONS['us-east'];
  const modelObj = PRICING_MODELS[pricingModel] || PRICING_MODELS['on-demand'];
  const tierObj = STORAGE_TIERS[storageTier] || STORAGE_TIERS.standard;
  const dbObj = DB_ENGINES[dbEngine] || DB_ENGINES.postgres;

  const monthlyHours = Math.max(1, hoursPerDay) * 30.4;

  const results = PROVIDERS.map((provider) => {
    const p = PROVIDER_RATES[provider];
    const osFactor = os === 'windows' ? p.osWindowsFactor : 1.0;

    const computeRaw =
      (vcpu * p.vcpuHour + ramGb * p.ramGbHour) *
      osFactor *
      monthlyHours *
      instances *
      regionObj.multiplier;
    const compute = round2(computeRaw * (1 - modelObj.discount));

    const storage = round2(storageGb * tierObj[provider] * regionObj.multiplier);

    const dbRaw =
      ((dbVcpu * p.dbVcpuHour + dbRamGb * p.dbRamGbHour) * monthlyHours * dbObj[provider] +
        dbStorageGb * p.dbStorageGbMonth) *
      regionObj.multiplier;
    const database = dbVcpu > 0 ? round2(dbRaw * (1 - modelObj.discount * 0.75)) : 0;

    const network = round2(Math.max(0, egressGb - 10) * p.egressGb * regionObj.multiplier);
    const kubernetes = includeK8s ? round2(p.managedK8sFee * regionObj.multiplier) : 0;

    const monthlyTotal = round2(compute + storage + database + network + kubernetes);
    const annualTotal = round2(monthlyTotal * 12);
    const onDemandTotal = round2(
      computeRaw + storage + dbRaw + network + kubernetes
    );
    const discountSavings = round2(Math.max(0, onDemandTotal - monthlyTotal));
    const carbonKg = round2(
      estimateCarbonKg(compute + kubernetes, region, provider, 'Compute') +
        estimateCarbonKg(database, region, provider, 'Database') +
        estimateCarbonKg(storage, region, provider, 'Storage')
    );

    return {
      provider,
      monthlyTotal,
      annualTotal,
      onDemandTotal,
      discountSavings,
      carbonKg,
      breakdown: {
        compute,
        storage,
        database,
        network,
        kubernetes,
      },
    };
  });

  const sorted = [...results].sort((a, b) => a.monthlyTotal - b.monthlyTotal);
  const cheapest = sorted[0];
  const mostExpensive = sorted[sorted.length - 1];
  const maxSavings = round2(mostExpensive.monthlyTotal - cheapest.monthlyTotal);
  const maxSavingsPct = mostExpensive.monthlyTotal
    ? round2((maxSavings / mostExpensive.monthlyTotal) * 100)
    : 0;

  return {
    region: { key: region, ...regionObj },
    pricingModel: { key: pricingModel, ...modelObj },
    providers: results,
    recommendation: {
      provider: cheapest.provider,
      monthlyTotal: cheapest.monthlyTotal,
      annualTotal: cheapest.annualTotal,
      savingsVsHighestMonthly: maxSavings,
      savingsVsHighestAnnual: round2(maxSavings * 12),
      savingsPercent: maxSavingsPct,
      lowestCarbonProvider: [...results].sort((a, b) => a.carbonKg - b.carbonKg)[0].provider,
    },
  };
}

export function runWhatIfSimulation(resources, params) {
  const {
    trafficGrowthPct = 20,      // expected annual traffic growth %
    reservedCoveragePct = 45,   // % of workloads moved to 1Y/3Y reserved
    spotAdoptionPct = 20,       // % of fault-tolerant compute moved to spot
    autoScalingEfficiency = 18, // % compute waste eliminated via autoscaling
    greenRegionShiftPct = 35,   // % of workloads migrated to renewable regions
  } = params;

  const active = resources.filter((r) => r.status === 'running');
  const currentMonthlySpend = round2(active.reduce((s, r) => s + r.monthlyCost, 0));
  const currentMonthlyCarbon = round2(active.reduce((s, r) => s + r.carbonKg, 0));

  const computeShare = active.length
    ? active
        .filter((r) => ['Compute', 'Kubernetes', 'Serverless'].includes(r.service))
        .reduce((s, r) => s + r.monthlyCost, 0) / Math.max(1, currentMonthlySpend)
    : 0.55;

  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  // Ensure coverage percentages don't exceed 100% combined
  const effectiveReserved = Math.min(100, Math.max(0, reservedCoveragePct));
  const effectiveSpot = Math.min(100 - effectiveReserved, Math.max(0, spotAdoptionPct));

  const reservedFactor = (effectiveReserved / 100) * 0.34;
  const spotFactor = (effectiveSpot / 100) * 0.58 * computeShare;
  const autoScaleFactor = (Math.max(0, autoScalingEfficiency) / 100) * 0.72 * computeShare;
  const combinedDiscount = Math.min(0.68, reservedFactor + spotFactor + autoScaleFactor);

  // Renewable region shift lowers carbon significantly, slight price delta (~1.5% savings avg with Oregon/Nordic mix)
  const carbonReductionRatio = Math.min(0.75, (greenRegionShiftPct / 100) * 0.72 + combinedDiscount * 0.3);

  const series = months.map((month, idx) => {
    const progress = (idx + 1) / 12;
    const growthMultiplier = 1 + (trafficGrowthPct / 100) * progress * 0.78;
    const rampAdoption = Math.min(1, 0.3 + progress * 0.85); // Gradual FinOps rollout

    const baselineCost = round2(currentMonthlySpend * growthMultiplier);
    const optimizedCost = round2(baselineCost * (1 - combinedDiscount * rampAdoption));
    const savings = round2(baselineCost - optimizedCost);

    const baselineCarbon = round2(currentMonthlyCarbon * growthMultiplier);
    const optimizedCarbon = round2(baselineCarbon * (1 - carbonReductionRatio * rampAdoption));

    return {
      month,
      baselineCost,
      optimizedCost,
      savings,
      baselineCarbon,
      optimizedCarbon,
    };
  });

  const annualBaseline = round2(series.reduce((s, d) => s + d.baselineCost, 0));
  const annualOptimized = round2(series.reduce((s, d) => s + d.optimizedCost, 0));
  const annualSavings = round2(annualBaseline - annualOptimized);
  const annualSavingsPct = annualBaseline ? round2((annualSavings / annualBaseline) * 100) : 0;
  const annualCarbonSaved = round2(
    series.reduce((s, d) => s + (d.baselineCarbon - d.optimizedCarbon), 0)
  );
  const endMonthSavings = series[series.length - 1].savings;

  return {
    currentMonthlySpend,
    currentMonthlyCarbon,
    annualBaseline,
    annualOptimized,
    annualSavings,
    annualSavingsPct,
    endMonthSavings,
    annualCarbonSaved,
    treesEquivalent: Math.round(annualCarbonSaved / 21.7),
    effectiveDiscountPct: round2(combinedDiscount * 100),
    series,
  };
}
