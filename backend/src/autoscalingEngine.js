// 24-Hour Auto-Scaling Simulator
// Rules: scale UP when CPU > 80%, scale DOWN when CPU < 30%, min 1 instance, max 5 instances.

const PATTERNS = {
  campus: {
    label: 'University Campus Portal',
    description: 'Low overnight traffic, sharp morning lecture login surge, midday peak, quiet late night.',
    multipliers: [
      0.18, 0.14, 0.12, 0.12, 0.16, 0.28,
      0.52, 0.85, 1.42, 1.75, 1.95, 2.25,
      1.65, 1.88, 2.05, 1.78, 1.45, 1.15,
      0.92, 0.80, 0.64, 0.45, 0.30, 0.22,
    ],
  },
  business: {
    label: 'SaaS Business Hours',
    description: 'Steady 9-to-5 office ramp with midday lunch plateau and minimal overnight activity.',
    multipliers: [
      0.20, 0.18, 0.15, 0.15, 0.20, 0.32,
      0.55, 0.90, 1.50, 1.85, 2.00, 1.92,
      1.55, 1.90, 2.05, 1.80, 1.35, 0.85,
      0.55, 0.42, 0.34, 0.28, 0.24, 0.20,
    ],
  },
  ecommerce: {
    label: 'Flash Sale / E-Commerce',
    description: 'Moderate baseline with dramatic afternoon and prime-time evening flash sale surges.',
    multipliers: [
      0.32, 0.24, 0.20, 0.18, 0.22, 0.35,
      0.58, 0.78, 1.05, 1.25, 1.45, 1.85,
      2.30, 2.15, 1.65, 1.50, 1.80, 2.25,
      2.65, 2.85, 2.55, 1.90, 1.15, 0.55,
    ],
  },
  spike: {
    label: 'Sudden Viral Traffic Spike',
    description: 'Normal morning load hit by a massive midday viral burst exceeding max capacity.',
    multipliers: [
      0.25, 0.22, 0.20, 0.20, 0.22, 0.28,
      0.40, 0.55, 0.72, 1.10, 2.40, 3.25,
      3.45, 3.10, 2.55, 1.95, 1.35, 0.95,
      0.68, 0.52, 0.40, 0.32, 0.28, 0.24,
    ],
  },
  'night-batch': {
    label: 'Nightly ETL & Batch Jobs',
    description: 'Quiet daytime app usage with heavy scheduled compute jobs between 00:00 and 05:00.',
    multipliers: [
      1.95, 2.45, 2.60, 2.35, 1.80, 1.10,
      0.55, 0.38, 0.48, 0.52, 0.56, 0.50,
      0.45, 0.48, 0.52, 0.46, 0.40, 0.32,
      0.28, 0.26, 0.25, 0.28, 0.65, 1.40,
    ],
  },
};

export function getAutoScalingPatterns() {
  return Object.entries(PATTERNS).map(([key, p]) => ({
    key,
    label: p.label,
    description: p.description,
    multipliers: p.multipliers,
  }));
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function simulate24HourAutoScaling(input = {}) {
  const {
    pattern = 'campus',
    baseWorkload = 150,          // requests/min baseline
    capacityPerInstance = 110,   // requests/min per instance at 100% CPU
    initialInstances = 2,
    scaleUpThreshold = 80,       // requirement: > 80%
    scaleDownThreshold = 30,     // requirement: < 30%
    minInstances = 1,            // requirement: min 1
    maxInstances = 5,            // requirement: max 5
    hourlyCostPerInstance = 0.21,// $/instance-hour (syncable with ABES rate card)
    customHourlyLoad = null,     // optional 24-element workload array
  } = input;

  const safeMin = Math.max(1, Math.min(5, Math.round(minInstances)));
  const safeMax = Math.max(safeMin, Math.min(5, Math.round(maxInstances)));
  let instances = Math.max(safeMin, Math.min(safeMax, Math.round(initialInstances)));

  const preset = PATTERNS[pattern] || PATTERNS.campus;

  const hourly = [];
  const events = [];
  let scaleUpCount = 0;
  let scaleDownCount = 0;
  let overloadHours = 0;

  for (let h = 0; h < 24; h++) {
    const label = `${String(h).padStart(2, '0')}:00`;
    const workload =
      Array.isArray(customHourlyLoad) && customHourlyLoad.length === 24
        ? Math.max(0, Math.round(Number(customHourlyLoad[h]) || 0))
        : Math.max(10, Math.round(baseWorkload * preset.multipliers[h]));

    const instancesBefore = instances;
    const rawCpuBefore = Math.round((workload / Math.max(1, instancesBefore * capacityPerInstance)) * 100);
    const cpuBefore = Math.min(100, rawCpuBefore);

    let action = 'steady';
    let reason = `CPU ${rawCpuBefore}% within target band (${scaleDownThreshold}%–${scaleUpThreshold}%)`;

    if (rawCpuBefore > scaleUpThreshold) {
      if (instances < safeMax) {
        instances += 1;
        action = 'scale_up';
        scaleUpCount += 1;
        reason = `CPU reached ${rawCpuBefore}% (> ${scaleUpThreshold}% threshold). Scaled UP from ${instancesBefore} → ${instances} instances.`;
      } else {
        action = 'capped_max';
        overloadHours += 1;
        reason = `CPU reached ${rawCpuBefore}% (> ${scaleUpThreshold}%), but already at maximum limit (${safeMax} instances).`;
      }
    } else if (rawCpuBefore < scaleDownThreshold) {
      if (instances > safeMin) {
        instances -= 1;
        action = 'scale_down';
        scaleDownCount += 1;
        reason = `CPU dropped to ${rawCpuBefore}% (< ${scaleDownThreshold}% threshold). Scaled DOWN from ${instancesBefore} → ${instances} instances.`;
      } else {
        action = 'at_min';
        reason = `CPU at ${rawCpuBefore}% (< ${scaleDownThreshold}%), holding at minimum floor (${safeMin} instance).`;
      }
    }

    const rawCpuAfter = Math.round((workload / Math.max(1, instances * capacityPerInstance)) * 100);
    const cpuAfter = Math.min(100, rawCpuAfter);

    if (rawCpuAfter > scaleUpThreshold && action !== 'capped_max') {
      overloadHours += 1;
    }

    const hourCost = round2(instances * hourlyCostPerInstance);

    if (action === 'scale_up' || action === 'scale_down' || action === 'capped_max') {
      events.push({
        id: `evt-${h}`,
        hour: label,
        hourIndex: h,
        action,
        fromInstances: instancesBefore,
        toInstances: instances,
        workload,
        triggerCpu: rawCpuBefore,
        resultingCpu: rawCpuAfter,
        reason,
      });
    }

    hourly.push({
      hour: label,
      hourIndex: h,
      workload,
      instancesBefore,
      instances,
      cpuBefore,
      rawCpuBefore,
      cpuAfter,
      rawCpuAfter,
      scaleUpThreshold,
      scaleDownThreshold,
      action,
      hourCost,
      reason,
    });
  }

  const totalInstanceHours = hourly.reduce((s, d) => s + d.instances, 0);
  const estimatedDailyCost = round2(totalInstanceHours * hourlyCostPerInstance);
  const staticMaxDailyCost = round2(24 * safeMax * hourlyCostPerInstance);
  const dailySavingsVsMax = round2(Math.max(0, staticMaxDailyCost - estimatedDailyCost));
  const savingsVsMaxPct =
    staticMaxDailyCost > 0 ? round2((dailySavingsVsMax / staticMaxDailyCost) * 100) : 0;

  const avgCpuBefore = Math.round(hourly.reduce((s, d) => s + d.cpuBefore, 0) / 24);
  const avgCpuAfter = Math.round(hourly.reduce((s, d) => s + d.cpuAfter, 0) / 24);
  const peakWorkload = Math.max(...hourly.map((d) => d.workload));
  const peakCpuBefore = Math.max(...hourly.map((d) => d.rawCpuBefore));
  const peakInstances = Math.max(...hourly.map((d) => d.instances));
  const minUsedInstances = Math.min(...hourly.map((d) => d.instances));

  return {
    config: {
      pattern,
      patternLabel: pattern === 'custom' ? 'Custom Hourly Workload' : preset.label,
      baseWorkload,
      capacityPerInstance,
      initialInstances: Math.max(safeMin, Math.min(safeMax, Math.round(initialInstances))),
      scaleUpThreshold,
      scaleDownThreshold,
      minInstances: safeMin,
      maxInstances: safeMax,
      hourlyCostPerInstance,
    },
    summary: {
      scaleUpCount,
      scaleDownCount,
      totalEvents: scaleUpCount + scaleDownCount,
      overloadHours,
      peakWorkload,
      peakCpuBefore,
      avgCpuBefore,
      avgCpuAfter,
      peakInstances,
      minUsedInstances,
      totalInstanceHours,
      estimatedDailyCost,
      staticMaxDailyCost,
      dailySavingsVsMax,
      savingsVsMaxPct,
    },
    hourly,
    events,
  };
}
