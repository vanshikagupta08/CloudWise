// CloudWise Service & Deployment Model Advisor
// Scores IaaS / PaaS / SaaS and Public / Private / Hybrid / Community with detailed rationale.

function clampScore(v) {
  return Math.max(8, Math.min(99, Math.round(v)));
}

export function recommendCloudModels(input) {
  const {
    workloadType = 'web-app',         // web-app | enterprise-erp | ml-analytics | crm-email | legacy-migration | research-portal
    controlLevel = 'medium',          // low | medium | high
    itExpertise = 'intermediate',     // beginner | intermediate | expert
    timeToMarket = 'fast',            // urgent | fast | flexible
    customOsNetworking = false,       // boolean
    teamSize = 'small',               // solo | small | medium | large
    dataSensitivity = 'internal',     // public | internal | confidential | regulated
    compliance = 'standard',          // none | standard | strict (HIPAA/PCI/Gov)
    existingOnPrem = false,           // boolean
    multiOrgSharing = false,          // boolean (e.g., universities, hospitals, banks)
    budgetPredictability = 'flexible',// payg | balanced | capex-owned
    trafficVariability = 'variable',  // steady | variable | spiky
  } = input;

  // ---------------------------------------------------------------------------
  // 1. SERVICE MODEL SCORING (IaaS vs PaaS vs SaaS)
  // ---------------------------------------------------------------------------
  const serviceScores = { IaaS: 35, PaaS: 40, SaaS: 35 };
  const serviceReasons = { IaaS: [], PaaS: [], SaaS: [] };

  // Control level
  if (controlLevel === 'high') {
    serviceScores.IaaS += 34;
    serviceScores.PaaS += 6;
    serviceScores.SaaS -= 16;
    serviceReasons.IaaS.push('High infrastructure control requested (OS, runtime, storage & network tuning).');
  } else if (controlLevel === 'medium') {
    serviceScores.PaaS += 30;
    serviceScores.IaaS += 12;
    serviceScores.SaaS += 6;
    serviceReasons.PaaS.push('Balanced control lets developers own code & data while offloading server patching.');
  } else {
    serviceScores.SaaS += 36;
    serviceScores.PaaS += 10;
    serviceScores.IaaS -= 18;
    serviceReasons.SaaS.push('Low operational control preference favors fully managed turnkey software.');
  }

  // IT Expertise
  if (itExpertise === 'expert') {
    serviceScores.IaaS += 18;
    serviceScores.PaaS += 10;
    serviceReasons.IaaS.push('Experienced DevOps/SysAdmin skills support managing virtual machines and networking.');
  } else if (itExpertise === 'intermediate') {
    serviceScores.PaaS += 18;
    serviceScores.SaaS += 8;
    serviceReasons.PaaS.push('Intermediate engineering teams ship fastest on managed runtimes and databases.');
  } else {
    serviceScores.SaaS += 24;
    serviceScores.PaaS += 8;
    serviceScores.IaaS -= 15;
    serviceReasons.SaaS.push('Minimal cloud admin overhead suits small or non-specialist teams.');
  }

  // Time to market
  if (timeToMarket === 'urgent') {
    serviceScores.SaaS += 22;
    serviceScores.PaaS += 14;
    serviceScores.IaaS -= 12;
    serviceReasons.SaaS.push('Urgent timeline favors ready-to-use software with near-zero setup.');
  } else if (timeToMarket === 'fast') {
    serviceScores.PaaS += 20;
    serviceScores.SaaS += 6;
    serviceReasons.PaaS.push('Fast delivery aligns with managed app platforms and CI/CD auto-deployment.');
  } else {
    serviceScores.IaaS += 14;
    serviceScores.PaaS += 8;
    serviceReasons.IaaS.push('Flexible timeline allows custom infrastructure architecture and optimization.');
  }

  // Custom OS / networking
  if (customOsNetworking) {
    serviceScores.IaaS += 26;
    serviceScores.PaaS -= 10;
    serviceScores.SaaS -= 20;
    serviceReasons.IaaS.push('Requires custom OS kernels, firewall rules, or specialized virtual networking.');
  }

  // Workload type
  if (workloadType === 'crm-email') {
    serviceScores.SaaS += 30;
    serviceReasons.SaaS.push('Standard productivity, email, or CRM workloads are ideal for SaaS.');
  } else if (workloadType === 'web-app') {
    serviceScores.PaaS += 20;
    serviceReasons.PaaS.push('Modern web apps & REST APIs thrive on auto-scaling PaaS runtimes.');
  } else if (workloadType === 'legacy-migration') {
    serviceScores.IaaS += 24;
    serviceReasons.IaaS.push('Lift-and-shift legacy workloads migrate cleanly to IaaS VMs first.');
  } else if (workloadType === 'ml-analytics') {
    serviceScores.IaaS += 14;
    serviceScores.PaaS += 16;
    serviceReasons.PaaS.push('Managed ML/analytics platforms simplify GPU pipelines and notebooks.');
    serviceReasons.IaaS.push('Dedicated GPU instances in IaaS give maximum tuning flexibility for custom models.');
  } else if (workloadType === 'enterprise-erp') {
    serviceScores.SaaS += 14;
    serviceScores.IaaS += 12;
    serviceReasons.SaaS.push('Many modern ERPs are offered as fully patched SaaS suites.');
  } else if (workloadType === 'research-portal') {
    serviceScores.PaaS += 14;
    serviceScores.IaaS += 10;
    serviceReasons.PaaS.push('Shared academic portals benefit from managed hosting and automated scaling.');
  }

  // Traffic variability
  if (trafficVariability === 'spiky') {
    serviceScores.PaaS += 10;
    serviceReasons.PaaS.push('Built-in auto-scaling handles sudden spikes with lower manual tuning.');
  }

  // Team size
  if (teamSize === 'solo') {
    serviceScores.SaaS += 10;
    serviceScores.PaaS += 8;
  } else if (teamSize === 'large') {
    serviceScores.IaaS += 10;
  }

  const serviceMeta = {
    IaaS: {
      name: 'IaaS',
      fullName: 'Infrastructure as a Service',
      tagline: 'Maximum control over virtual machines, storage, OS, and networking.',
      examples: ['ABES Compute VMs', 'AWS EC2', 'Azure Virtual Machines', 'GCP Compute Engine'],
      pros: ['Full OS & network customization', 'Smooth lift-and-shift for legacy apps', 'Granular hardware selection (GPU/high-RAM)'],
      cons: ['You manage OS patching, security & scaling', 'Higher DevOps overhead', 'Risk of idle resource spend'],
      responsibility: 'You manage OS, runtime, middleware, data, and app; provider manages physical hardware & virtualization.',
    },
    PaaS: {
      name: 'PaaS',
      fullName: 'Platform as a Service',
      tagline: 'Focus on building application code while the cloud manages servers & scaling.',
      examples: ['ABES App Runtime & Managed DB', 'AWS Elastic Beanstalk', 'Azure App Service', 'Google App Engine / Render'],
      pros: ['Fastest developer productivity', 'Automated OS patching & built-in scaling', 'Managed databases & CI/CD integration'],
      cons: ['Less low-level OS/network control', 'Potential platform lock-in', 'Custom binary constraints'],
      responsibility: 'You manage app code & data; provider manages OS, runtime, middleware, and infrastructure.',
    },
    SaaS: {
      name: 'SaaS',
      fullName: 'Software as a Service',
      tagline: 'Ready-to-use software delivered over the web with zero infrastructure management.',
      examples: ['Google Workspace', 'Microsoft 365', 'Salesforce', 'Canvas LMS / Slack'],
      pros: ['Immediate deployment (day 1)', 'Predictable per-user subscription cost', 'Zero patching or uptime maintenance'],
      cons: ['Limited customization & integrations', 'Less control over underlying infrastructure', 'Data residency depends on vendor'],
      responsibility: 'You manage users & configuration; provider manages the entire stack end-to-end.',
    },
  };

  // ---------------------------------------------------------------------------
  // 2. DEPLOYMENT MODEL SCORING (Public vs Private vs Hybrid vs Community)
  // ---------------------------------------------------------------------------
  const deployScores = { Public: 40, Private: 25, Hybrid: 30, Community: 20 };
  const deployReasons = { Public: [], Private: [], Hybrid: [], Community: [] };

  // Data sensitivity
  if (dataSensitivity === 'public') {
    deployScores.Public += 32;
    deployReasons.Public.push('Public or non-sensitive data gains maximum agility & lowest cost in Public Cloud.');
  } else if (dataSensitivity === 'internal') {
    deployScores.Public += 20;
    deployScores.Hybrid += 14;
    deployReasons.Public.push('Internal workloads run securely in Public Cloud with standard encryption & IAM.');
  } else if (dataSensitivity === 'confidential') {
    deployScores.Private += 26;
    deployScores.Hybrid += 24;
    deployScores.Community += 10;
    deployReasons.Private.push('Confidential data benefits from dedicated single-tenant isolation.');
    deployReasons.Hybrid.push('Keep sensitive databases private while running front-ends on elastic public nodes.');
  } else {
    // regulated
    deployScores.Private += 34;
    deployScores.Hybrid += 22;
    deployScores.Community += 18;
    deployScores.Public -= 15;
    deployReasons.Private.push('Highly regulated workloads demand strict isolation and custom audit controls.');
  }

  // Compliance
  if (compliance === 'strict') {
    deployScores.Private += 22;
    deployScores.Hybrid += 18;
    deployScores.Community += 16;
    deployScores.Public -= 10;
    deployReasons.Private.push('Strict compliance (HIPAA / PCI-DSS / Gov) favors dedicated hardware policies.');
  } else if (compliance === 'standard') {
    deployScores.Public += 12;
    deployScores.Hybrid += 10;
    deployReasons.Public.push('Standard security compliance (SOC2 / ISO 27001) is natively certified by major public clouds.');
  } else {
    deployScores.Public += 18;
    deployReasons.Public.push('Low regulatory overhead makes Public Cloud the most cost-effective choice.');
  }

  // Existing on-prem infrastructure
  if (existingOnPrem) {
    deployScores.Hybrid += 38;
    deployScores.Private += 10;
    deployScores.Public -= 8;
    deployReasons.Hybrid.push('Integrates your existing on-premises servers seamlessly with elastic cloud bursting.');
  }

  // Multi-organization sharing
  if (multiOrgSharing) {
    deployScores.Community += 52;
    deployReasons.Community.push('Shared across partner institutions (universities, healthcare, or government) with common compliance needs.');
  }

  // Workload type bonus
  if (workloadType === 'research-portal') {
    deployScores.Community += 24;
    deployReasons.Community.push('Academic & research collaborations often share Community Cloud infrastructure.');
  } else if (workloadType === 'legacy-migration' && existingOnPrem) {
    deployScores.Hybrid += 14;
    deployReasons.Hybrid.push('Gradual legacy modernization works best through a Hybrid bridge.');
  }

  // Budget model
  if (budgetPredictability === 'payg') {
    deployScores.Public += 20;
    deployScores.Private -= 12;
    deployReasons.Public.push('Pay-as-you-go pricing avoids large upfront hardware capital expenditure.');
  } else if (budgetPredictability === 'capex-owned') {
    deployScores.Private += 20;
    deployScores.Hybrid += 10;
    deployReasons.Private.push('Willingness to invest in owned/dedicated infrastructure aligns with Private Cloud.');
  } else {
    deployScores.Hybrid += 10;
    deployScores.Public += 8;
  }

  // Traffic variability
  if (trafficVariability === 'spiky') {
    deployScores.Public += 14;
    deployScores.Hybrid += 10;
    deployReasons.Public.push('Public Cloud offers virtually unlimited elastic capacity during sudden traffic spikes.');
  }

  const deployMeta = {
    Public: {
      name: 'Public Cloud',
      tagline: 'Shared multi-tenant infrastructure delivered on-demand over the internet.',
      examples: ['AWS', 'Microsoft Azure', 'Google Cloud', 'ABES Public Zone'],
      pros: ['Lowest upfront cost (OpEx pay-as-you-go)', 'Massive global elasticity & rapid scaling', 'Zero physical hardware maintenance'],
      cons: ['Shared underlying physical hardware', 'Data residency & egress cost management needed'],
      bestFor: 'Startups, SaaS products, web apps, dev/test environments, and spiky workloads.',
    },
    Private: {
      name: 'Private Cloud',
      tagline: 'Dedicated single-tenant cloud environment exclusively for your organization.',
      examples: ['OpenStack Private', 'VMware vSphere / VCF', 'Dedicated ABES Vault'],
      pros: ['Maximum isolation, security & control', 'Tailored regulatory & audit compliance', 'Consistent performance without noisy neighbors'],
      cons: ['Highest upfront cost (CapEx) & staffing', 'Limited burst elasticity compared to Public Cloud'],
      bestFor: 'Banks, defense, healthcare core records, and sensitive intellectual property.',
    },
    Hybrid: {
      name: 'Hybrid Cloud',
      tagline: 'Connects private/on-prem systems with public cloud for flexible workload placement.',
      examples: ['AWS Outposts + EC2', 'Azure Arc + AKS', 'On-Prem DB + Public Web Tier'],
      pros: ['Keep sensitive data private while bursting compute', 'Protects existing on-prem investments', 'Best path for phased cloud migration'],
      cons: ['Higher networking & security complexity', 'Requires unified monitoring & identity across environments'],
      bestFor: 'Enterprises with legacy data centers, retail peak bursting, and regulated industries.',
    },
    Community: {
      name: 'Community Cloud',
      tagline: 'Infrastructure jointly shared by organizations with common security or mission goals.',
      examples: ['University Research Consortia', 'Healthcare HIE Cloud', 'GovCloud Community'],
      pros: ['Costs split across participating organizations', 'Shared industry-specific compliance & policies', 'Facilitates secure inter-org data collaboration'],
      cons: ['Shared governance takes coordination', 'Lower elasticity than hyperscale Public Cloud'],
      bestFor: 'Colleges/universities, hospitals, government agencies, and research networks.',
    },
  };

  const rank = (scores, meta, reasons) =>
    Object.entries(scores)
      .map(([key, raw]) => ({
        key,
        score: clampScore(raw),
        ...meta[key],
        reasons: reasons[key].length
          ? reasons[key]
          : ['Balanced baseline option for general cloud workloads.'],
      }))
      .sort((a, b) => b.score - a.score);

  const serviceRankings = rank(serviceScores, serviceMeta, serviceReasons);
  const deploymentRankings = rank(deployScores, deployMeta, deployReasons);

  const topService = serviceRankings[0];
  const topDeploy = deploymentRankings[0];

  const summary = `Based on your requirements, ${topService.fullName} (${topService.name}) deployed on a ${topDeploy.name} is the strongest match — combining ${topService.name}'s operational model with ${topDeploy.name}'s security and cost profile.`;

  return {
    summary,
    recommendedService: topService,
    recommendedDeployment: topDeploy,
    serviceRankings,
    deploymentRankings,
    inputs: {
      workloadType,
      controlLevel,
      itExpertise,
      timeToMarket,
      customOsNetworking,
      teamSize,
      dataSensitivity,
      compliance,
      existingOnPrem,
      multiOrgSharing,
      budgetPredictability,
      trafficVariability,
    },
  };
}
