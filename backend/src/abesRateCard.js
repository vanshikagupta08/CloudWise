// Separate Configurable ABES Fictional Cloud Rate Card
// Clearly flagged as SAMPLE rates until official ABES Cloud rates are provided.

export const DEFAULT_ABES_RATE_CARD = {
  id: 'abes-sample-v1',
  providerName: 'ABES Cloud',
  label: 'ABES Cloud Sample Rate Card (Fictional)',
  isSampleRates: true,
  disclaimer:
    'SAMPLE FICTIONAL RATES ONLY — These illustrative unit prices are used for hackathon demonstration and cost modeling until official ABES Cloud rates are provided.',
  currency: 'USD',
  updatedAt: '2026-12-19T00:00:00.000Z',
  rates: {
    vcpuPerHour: 0.032,           // $/vCPU-hour
    ramGbPerHour: 0.0042,         // $/GB RAM-hour
    storageStandardGbMonth: 0.018,// $/GB-month (Standard Object)
    storageSsdGbMonth: 0.085,     // $/GB-month (High-IOPS SSD Block)
    storageArchiveGbMonth: 0.0035,// $/GB-month (Cold Archive)
    bandwidthEgressGb: 0.065,     // $/GB egress after free tier
    freeEgressGbMonth: 25,        // GB free egress per month
    managedDbVcpuHour: 0.055,     // $/DB vCPU-hour
    managedDbRamGbHour: 0.0085,   // $/DB RAM GB-hour
    managedDbStorageGbMonth: 0.09,// $/DB storage GB-month
    backupGbMonth: 0.03,          // $/GB-month automated backup
    loadBalancerMonth: 16.0,      // $/month per load balancer
    windowsOsMultiplier: 1.32,    // OS licensing multiplier for Windows
    reserved1yDiscountPct: 28,    // % discount for 1-Year Commitment
    reserved3yDiscountPct: 48,    // % discount for 3-Year Commitment
    academicDiscountPct: 15,      // % extra ABES campus/student discount toggle
  },
};

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function calculateAbesEstimate(rateCard, config) {
  const r = rateCard.rates;
  const {
    vcpu = 4,
    ramGb = 16,
    instances = 2,
    hoursPerDay = 24,
    os = 'linux',
    storageStandardGb = 400,
    storageSsdGb = 120,
    storageArchiveGb = 250,
    bandwidthEgressGb = 200,
    dbVcpu = 2,
    dbRamGb = 8,
    dbStorageGb = 150,
    backupGb = 100,
    loadBalancers = 1,
    pricingModel = 'on-demand', // on-demand | reserved-1y | reserved-3y
    applyAcademicDiscount = true,
  } = config;

  const monthlyHours = Math.max(1, hoursPerDay) * 30.4;
  const osFactor = os === 'windows' ? r.windowsOsMultiplier : 1.0;

  let commitmentPct = 0;
  if (pricingModel === 'reserved-1y') commitmentPct = r.reserved1yDiscountPct;
  else if (pricingModel === 'reserved-3y') commitmentPct = r.reserved3yDiscountPct;

  const computeBeforeDiscount =
    (vcpu * r.vcpuPerHour + ramGb * r.ramGbPerHour) * osFactor * monthlyHours * instances;
  const compute = round2(computeBeforeDiscount * (1 - commitmentPct / 100));

  const storageStandard = round2(storageStandardGb * r.storageStandardGbMonth);
  const storageSsd = round2(storageSsdGb * r.storageSsdGbMonth);
  const storageArchive = round2(storageArchiveGb * r.storageArchiveGbMonth);
  const storageTotal = round2(storageStandard + storageSsd + storageArchive);

  const dbBeforeDiscount =
    dbVcpu > 0
      ? (dbVcpu * r.managedDbVcpuHour + dbRamGb * r.managedDbRamGbHour) * monthlyHours +
        dbStorageGb * r.managedDbStorageGbMonth
      : 0;
  const database = round2(dbBeforeDiscount * (1 - (commitmentPct * 0.65) / 100));

  const billableEgress = Math.max(0, bandwidthEgressGb - r.freeEgressGbMonth);
  const network = round2(billableEgress * r.bandwidthEgressGb);
  const backup = round2(backupGb * r.backupGbMonth);
  const loadBalancer = round2(loadBalancers * r.loadBalancerMonth);

  const subtotalBeforeCommitment = round2(
    computeBeforeDiscount + storageTotal + dbBeforeDiscount + network + backup + loadBalancer
  );
  const subtotalAfterCommitment = round2(
    compute + storageTotal + database + network + backup + loadBalancer
  );
  const commitmentSavings = round2(Math.max(0, subtotalBeforeCommitment - subtotalAfterCommitment));

  const academicSavings = applyAcademicDiscount
    ? round2(subtotalAfterCommitment * (r.academicDiscountPct / 100))
    : 0;

  const monthlyTotal = round2(Math.max(0, subtotalAfterCommitment - academicSavings));
  const annualTotal = round2(monthlyTotal * 12);

  return {
    rateCardMeta: {
      providerName: rateCard.providerName,
      label: rateCard.label,
      isSampleRates: rateCard.isSampleRates,
      disclaimer: rateCard.disclaimer,
      currency: rateCard.currency,
      updatedAt: rateCard.updatedAt,
    },
    monthlyHours: round2(monthlyHours),
    billableEgressGb: billableEgress,
    commitmentPct,
    academicDiscountPct: applyAcademicDiscount ? r.academicDiscountPct : 0,
    subtotalBeforeCommitment,
    commitmentSavings,
    academicSavings,
    monthlyTotal,
    annualTotal,
    hourlyEffectiveRate: round2(monthlyTotal / 730),
    breakdown: [
      { category: 'Compute', cost: compute },
      { category: 'Database', cost: database },
      { category: 'Storage', cost: storageTotal },
      { category: 'Network', cost: network },
      { category: 'Backup', cost: backup },
      { category: 'Load Balancer', cost: loadBalancer },
    ],
    storageDetails: {
      standard: storageStandard,
      ssd: storageSsd,
      archive: storageArchive,
    },
  };
}
