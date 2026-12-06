import type {
  ChangeLog,
  CompetitorProfile,
  CompetitorRecord,
  IntelDatabase,
  StrategicBrief,
} from '../src/types.ts';

export function buildRealisticDemoDatabase(): IntelDatabase {
  const now = new Date();
  const todayIso = now.toISOString();
  const lastMonthDate = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000);
  const lastMonthIso = lastMonthDate.toISOString();
  const twoWeeksAgoIso = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const fiveDaysAgoIso = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString();

  // --- LINEAR ---
  const linearLastMonth: CompetitorProfile = {
    competitor_name: 'Linear',
    tagline_and_positioning: 'Linear is a purpose-built tool for planning and building products.',
    target_audience: 'High-velocity software engineering and product design teams at startups and scale-ups.',
    pricing_tiers: [
      {
        tier_name: 'Free',
        monthly_price: '$0 / user / mo',
        annual_price: '$0 / user / mo',
        key_features: ['Unlimited members', '250 active issues', 'Basic GitHub & Slack sync', '2 teams'],
      },
      {
        tier_name: 'Standard',
        monthly_price: '$10 / user / mo',
        annual_price: '$8 / user / mo',
        key_features: ['Unlimited issues & file uploads', '5 teams', 'Admin roles', 'Private teams'],
      },
      {
        tier_name: 'Plus',
        monthly_price: '$18 / user / mo',
        annual_price: '$14 / user / mo',
        key_features: ['Unlimited teams', 'Roadmaps & Initiatives', 'SLAs', 'Google Sheets & Zendesk integrations'],
      },
      {
        tier_name: 'Enterprise',
        monthly_price: 'Custom',
        annual_price: 'Custom',
        key_features: ['SAML SSO & SCIM', 'HIPAA compliance', 'Migration assistant', '99.9% SLA'],
      },
    ],
    core_differentiators: [
      'Keyboard-first sub-50ms local-first sync engine',
      'Opinionated Cycles and Roadmap workflows',
      'Deep two-way GitHub/GitLab pull request automation',
    ],
  };

  const linearToday: CompetitorProfile = {
    competitor_name: 'Linear',
    tagline_and_positioning: 'Purpose-built for modern product development, autonomous issue triage, and customer-driven roadmaps.',
    target_audience: 'Product engineering orgs, scaling SaaS companies, and enterprise R&D teams.',
    pricing_tiers: [
      {
        tier_name: 'Free',
        monthly_price: '$0 / user / mo',
        annual_price: '$0 / user / mo',
        key_features: ['Unlimited members', '150 active issues cap', 'Slack sync only (GitHub moved to Standard)', '2 teams'],
      },
      {
        tier_name: 'Standard',
        monthly_price: '$10 / user / mo',
        annual_price: '$8 / user / mo',
        key_features: ['Unlimited issues & file uploads', 'GitHub & GitLab sync', '5 teams', 'Private teams'],
      },
      {
        tier_name: 'Plus',
        monthly_price: '$20 / user / mo',
        annual_price: '$16 / user / mo',
        key_features: ['Unlimited teams', 'Customer Requests & Insights', 'AI Issue Triage & Duplicate Detection', 'SLAs & Sub-initiatives'],
      },
      {
        tier_name: 'Enterprise',
        monthly_price: 'Custom',
        annual_price: 'Custom',
        key_features: ['SAML SSO & SCIM', 'HIPAA compliance', 'Linear Asks unlimited intake', 'Dedicated account engineering'],
      },
    ],
    core_differentiators: [
      'Keyboard-first sub-50ms local-first sync engine',
      'AI-powered issue triage and customer feedback linking',
      'Deep two-way GitHub/GitLab pull request automation',
    ],
  };

  // --- CLICKUP ---
  const clickupLastMonth: CompetitorProfile = {
    competitor_name: 'ClickUp',
    tagline_and_positioning: 'One app to replace them all. Tasks, Docs, Goals, and Chat in one place.',
    target_audience: 'SMBs, agencies, operations teams, and startups consolidating multiple productivity tools.',
    pricing_tiers: [
      {
        tier_name: 'Free Forever',
        monthly_price: '$0 / user / mo',
        annual_price: '$0 / user / mo',
        key_features: ['100MB storage', 'Unlimited tasks', 'Whiteboards & Collaborative Docs', '24/7 support'],
      },
      {
        tier_name: 'Unlimited',
        monthly_price: '$10 / user / mo',
        annual_price: '$7 / user / mo',
        key_features: ['Unlimited storage', 'Unlimited integrations', 'Gantt charts & Dashboards', '1,000 automations/mo'],
      },
      {
        tier_name: 'Business',
        monthly_price: '$19 / user / mo',
        annual_price: '$12 / user / mo',
        key_features: ['Google SSO', 'Unlimited teams', 'Custom exporting', 'Time tracking & Mind Maps'],
      },
      {
        tier_name: 'Enterprise',
        monthly_price: 'Custom',
        annual_price: 'Custom',
        key_features: ['White labeling', 'SAML SSO & HIPAA', 'MSA & Dedicated CSM', 'Unlimited custom roles'],
      },
    ],
    core_differentiators: [
      'All-in-one suite combining tasks, docs, chat, and whiteboards',
      'ClickUp Brain AI add-on available at $5 / user / mo',
      '15+ customizable hierarchy views per workspace',
    ],
  };

  const clickupToday: CompetitorProfile = {
    competitor_name: 'ClickUp',
    tagline_and_positioning: 'The converged AI workspace connecting tasks, docs, and enterprise knowledge.',
    target_audience: 'Mid-market cross-functional PMO teams, agencies, and multi-department enterprises.',
    pricing_tiers: [
      {
        tier_name: 'Free Forever',
        monthly_price: '$0 / user / mo',
        annual_price: '$0 / user / mo',
        key_features: ['60MB storage (reduced from 100MB)', 'Unlimited tasks', 'Collaborative Docs', '60 custom field uses'],
      },
      {
        tier_name: 'Unlimited',
        monthly_price: '$10 / user / mo',
        annual_price: '$7 / user / mo',
        key_features: ['Unlimited storage', 'Unlimited integrations', 'Gantt charts', '1,000 automations/mo'],
      },
      {
        tier_name: 'Business',
        monthly_price: '$22 / user / mo',
        annual_price: '$14 / user / mo',
        key_features: ['Google SSO', 'Unlimited teams', 'Workload & Sprint capacity', 'ClickUp Brain AI ($7/user/mo add-on)'],
      },
      {
        tier_name: 'Enterprise',
        monthly_price: 'Custom',
        annual_price: 'Custom',
        key_features: ['White labeling', 'SAML SSO & HIPAA', 'Enterprise AI Search & Connectors', 'Dedicated CSM'],
      },
    ],
    core_differentiators: [
      'All-in-one suite combining tasks, docs, chat, and whiteboards',
      'ClickUp Brain AI add-on ($7/user/mo) with workspace knowledge search',
      'Deep custom hierarchy and department-level dashboards',
    ],
  };

  // --- ASANA ---
  const asanaLastMonth: CompetitorProfile = {
    competitor_name: 'Asana',
    tagline_and_positioning: 'Work smarter with the #1 work management platform for cross-team coordination.',
    target_audience: 'Mid-market and enterprise marketing, operations, and PMO departments.',
    pricing_tiers: [
      {
        tier_name: 'Personal',
        monthly_price: '$0 / user / mo',
        annual_price: '$0 / user / mo',
        key_features: ['Up to 15 teammates', 'Unlimited tasks & projects', 'List, Board, Calendar views'],
      },
      {
        tier_name: 'Starter',
        monthly_price: '$13.49 / user / mo',
        annual_price: '$10.99 / user / mo',
        key_features: ['Timeline & Gantt views', 'Workflow Builder (250 automations)', 'Asana AI basic summaries', 'Custom fields'],
      },
      {
        tier_name: 'Advanced',
        monthly_price: '$30.49 / user / mo',
        annual_price: '$24.99 / user / mo',
        key_features: ['Portfolios & Goals', 'Workload management', '25,000 automations/mo', 'Time tracking & Salesforce sync'],
      },
      {
        tier_name: 'Enterprise',
        monthly_price: 'Custom',
        annual_price: 'Custom',
        key_features: ['SAML SSO & SCIM', 'Audit log API', 'Custom branding', '24/7 priority support'],
      },
    ],
    core_differentiators: [
      'Proprietary Work Graph linking company OKRs to daily tasks',
      'Mature enterprise compliance and portfolio governance',
      'No-code AI Studio workflow rules',
    ],
  };

  const asanaToday: CompetitorProfile = {
    competitor_name: 'Asana',
    tagline_and_positioning: 'Connect company-wide strategy to execution with Asana AI Teammates.',
    target_audience: 'Enterprise PMO, IT operations, and Fortune 500 cross-functional leadership.',
    pricing_tiers: [
      {
        tier_name: 'Personal',
        monthly_price: '$0 / user / mo',
        annual_price: '$0 / user / mo',
        key_features: ['Up to 10 teammates (down from 15)', 'Unlimited tasks & projects', 'List, Board, Calendar views'],
      },
      {
        tier_name: 'Starter',
        monthly_price: '$13.49 / user / mo',
        annual_price: '$10.99 / user / mo',
        key_features: ['Timeline & Gantt views', 'Workflow Builder (250 automations)', 'Custom fields (AI Studio removed from Starter)'],
      },
      {
        tier_name: 'Advanced',
        monthly_price: '$30.49 / user / mo',
        annual_price: '$24.99 / user / mo',
        key_features: ['Portfolios & Goals', 'Asana AI Studio & Smart Workflows', '25,000 automations/mo', 'Salesforce & Tableau sync'],
      },
      {
        tier_name: 'Enterprise',
        monthly_price: 'Custom',
        annual_price: 'Custom',
        key_features: ['SAML SSO & SCIM', 'Unlimited AI Teammate rules', 'Data residency & HIPAA', '24/7 priority support'],
      },
    ],
    core_differentiators: [
      'Proprietary Work Graph linking company OKRs to daily tasks',
      'Enterprise AI Teammates gated to Advanced & Enterprise tiers',
      'Mature compliance and multi-portfolio executive reporting',
    ],
  };

  const competitors: CompetitorRecord[] = [
    {
      id: 'comp_linear',
      name: 'Linear',
      domain: 'linear.app',
      sourceUrl: 'https://linear.app/pricing',
      createdAt: lastMonthIso,
      updatedAt: todayIso,
      latestProfile: linearToday,
      snapshots: [
        {
          id: 'snap_linear_1',
          competitorId: 'comp_linear',
          timestamp: lastMonthIso,
          label: 'Last Month',
          sourceUrl: 'https://linear.app/pricing',
          sourceMode: 'demo',
          rawTextExcerpt: 'Linear Pricing (Last Month): Free $0 up to 250 issues with GitHub sync; Standard $8/mo annual; Plus $14/mo annual.',
          profile: linearLastMonth,
        },
        {
          id: 'snap_linear_2',
          competitorId: 'comp_linear',
          timestamp: todayIso,
          label: 'Today',
          sourceUrl: 'https://linear.app/pricing',
          sourceMode: 'demo',
          rawTextExcerpt: 'Linear Pricing (Today): Free $0 capped at 150 active issues without GitHub sync; Standard $8/mo; Plus $16/mo annual ($20 monthly) with AI Triage.',
          profile: linearToday,
        },
      ],
    },
    {
      id: 'comp_clickup',
      name: 'ClickUp',
      domain: 'clickup.com',
      sourceUrl: 'https://clickup.com/pricing',
      createdAt: lastMonthIso,
      updatedAt: fiveDaysAgoIso,
      latestProfile: clickupToday,
      snapshots: [
        {
          id: 'snap_clickup_1',
          competitorId: 'comp_clickup',
          timestamp: lastMonthIso,
          label: 'Last Month',
          sourceUrl: 'https://clickup.com/pricing',
          sourceMode: 'demo',
          rawTextExcerpt: 'ClickUp Pricing (Last Month): Free Forever 100MB; Unlimited $7/mo; Business $12/mo annual ($19 monthly); AI add-on $5/mo.',
          profile: clickupLastMonth,
        },
        {
          id: 'snap_clickup_2',
          competitorId: 'comp_clickup',
          timestamp: fiveDaysAgoIso,
          label: 'Today',
          sourceUrl: 'https://clickup.com/pricing',
          sourceMode: 'demo',
          rawTextExcerpt: 'ClickUp Pricing (Today): Free Forever 60MB; Business $14/mo annual ($22 monthly); ClickUp Brain AI add-on raised to $7/user/mo.',
          profile: clickupToday,
        },
      ],
    },
    {
      id: 'comp_asana',
      name: 'Asana',
      domain: 'asana.com',
      sourceUrl: 'https://asana.com/pricing',
      createdAt: lastMonthIso,
      updatedAt: twoWeeksAgoIso,
      latestProfile: asanaToday,
      snapshots: [
        {
          id: 'snap_asana_1',
          competitorId: 'comp_asana',
          timestamp: lastMonthIso,
          label: 'Last Month',
          sourceUrl: 'https://asana.com/pricing',
          sourceMode: 'demo',
          rawTextExcerpt: 'Asana Pricing (Last Month): Personal $0 up to 15 teammates; Starter $10.99/mo with basic AI summaries; Advanced $24.99/mo.',
          profile: asanaLastMonth,
        },
        {
          id: 'snap_asana_2',
          competitorId: 'comp_asana',
          timestamp: twoWeeksAgoIso,
          label: 'Today',
          sourceUrl: 'https://asana.com/pricing',
          sourceMode: 'demo',
          rawTextExcerpt: 'Asana Pricing (Today): Personal $0 reduced to 10 teammates; AI Studio gated to Advanced ($24.99/mo) & Enterprise.',
          profile: asanaToday,
        },
      ],
    },
  ];

  const changes: ChangeLog[] = [
    {
      id: 'chg_linear_1',
      competitorId: 'comp_linear',
      competitorName: 'Linear',
      timestamp: todayIso,
      sourceUrl: 'https://linear.app/pricing',
      severity: 'HIGH',
      category: 'Pricing',
      title: 'Plus tier monthly & annual price increase',
      beforeValue: 'Plus Plan: $14/user/mo annual ($18 monthly)',
      afterValue: 'Plus Plan: $16/user/mo annual ($20 monthly)',
      impactAnalysis: '14% price hike on scaling product teams creates pricing headroom for nimble startup alternatives.',
      previousSnapshotId: 'snap_linear_1',
      newSnapshotId: 'snap_linear_2',
    },
    {
      id: 'chg_linear_2',
      competitorId: 'comp_linear',
      competitorName: 'Linear',
      timestamp: todayIso,
      sourceUrl: 'https://linear.app/pricing',
      severity: 'HIGH',
      category: 'Feature Gating',
      title: 'Free tier issue cap lowered & GitHub sync gated',
      beforeValue: 'Free: 250 active issues + Basic GitHub sync',
      afterValue: 'Free: 150 active issues + GitHub sync moved to Standard ($8/mo)',
      impactAnalysis: 'Seed-stage engineering teams hit the paid paywall much earlier just to connect GitHub PRs.',
      previousSnapshotId: 'snap_linear_1',
      newSnapshotId: 'snap_linear_2',
    },
    {
      id: 'chg_clickup_1',
      competitorId: 'comp_clickup',
      competitorName: 'ClickUp',
      timestamp: fiveDaysAgoIso,
      sourceUrl: 'https://clickup.com/pricing',
      severity: 'HIGH',
      category: 'Pricing',
      title: 'Business tier & AI add-on price hike',
      beforeValue: 'Business: $12/user/mo annual · Brain AI add-on: $5/user/mo',
      afterValue: 'Business: $14/user/mo annual · Brain AI add-on: $7/user/mo',
      impactAnalysis: 'Effective cost with AI rises from $17 to $21/user/mo (+23.5%), hurting cost-sensitive SMB retention.',
      previousSnapshotId: 'snap_clickup_1',
      newSnapshotId: 'snap_clickup_2',
    },
    {
      id: 'chg_clickup_2',
      competitorId: 'comp_clickup',
      competitorName: 'ClickUp',
      timestamp: fiveDaysAgoIso,
      sourceUrl: 'https://clickup.com/pricing',
      severity: 'MEDIUM',
      category: 'Audience Shift',
      title: 'Shift toward mid-market PMO & enterprise AI search',
      beforeValue: 'SMBs, agencies, and startups consolidating tools',
      afterValue: 'Mid-market cross-functional PMO teams & enterprises',
      impactAnalysis: 'Product complexity and onboarding weight continue to climb away from lean 5–20 person startups.',
      previousSnapshotId: 'snap_clickup_1',
      newSnapshotId: 'snap_clickup_2',
    },
    {
      id: 'chg_asana_1',
      competitorId: 'comp_asana',
      competitorName: 'Asana',
      timestamp: twoWeeksAgoIso,
      sourceUrl: 'https://asana.com/pricing',
      severity: 'HIGH',
      category: 'Free Tier',
      title: 'Personal free plan seat limit cut by 33%',
      beforeValue: 'Personal Free: Up to 15 teammates',
      afterValue: 'Personal Free: Up to 10 teammates',
      impactAnalysis: 'Growing startup teams between 11–15 seats are forced onto $10.99/user/mo Starter plans prematurely.',
      previousSnapshotId: 'snap_asana_1',
      newSnapshotId: 'snap_asana_2',
    },
    {
      id: 'chg_asana_2',
      competitorId: 'comp_asana',
      competitorName: 'Asana',
      timestamp: twoWeeksAgoIso,
      sourceUrl: 'https://asana.com/pricing',
      severity: 'HIGH',
      category: 'Feature Gating',
      title: 'AI Studio capabilities gated to Advanced ($24.99/mo)',
      beforeValue: 'Starter ($10.99/mo): Included basic Asana AI summaries',
      afterValue: 'Starter ($10.99/mo): AI Studio removed; requires Advanced ($24.99/mo)',
      impactAnalysis: 'Creates a steep $14/user/mo jump for any small team wanting native AI workflow automation.',
      previousSnapshotId: 'snap_asana_1',
      newSnapshotId: 'snap_asana_2',
    },
    {
      id: 'chg_linear_3',
      competitorId: 'comp_linear',
      competitorName: 'Linear',
      timestamp: todayIso,
      sourceUrl: 'https://linear.app/pricing',
      severity: 'LOW',
      category: 'Positioning & Copy',
      title: 'Homepage tagline updated to highlight autonomous triage',
      beforeValue: 'Purpose-built tool for planning and building products.',
      afterValue: 'Modern product development, autonomous issue triage, and customer-driven roadmaps.',
      impactAnalysis: 'Signals Linear is reframing itself as an intelligent product ops hub rather than just an issue tracker.',
      previousSnapshotId: 'snap_linear_1',
      newSnapshotId: 'snap_linear_2',
    },
  ];

  const strategicBrief: StrategicBrief = {
    id: 'brief_demo_initial',
    generatedAt: todayIso,
    startupContext: 'Early-stage AI-native product execution & project workspace for 5–50 person startup teams.',
    executiveSummary:
      'Incumbents are aggressively tightening free tiers and gating AI capabilities behind $16–$25/user/mo plans. Linear removed GitHub sync from Free and raised Plus to $16/mo, ClickUp pushed Business + AI to $21/user/mo, and Asana gated AI Studio to its $24.99 Advanced tier—opening a clear underserved gap for an AI-included, developer-friendly tier under $12/seat.',
    positioningAndPricingGaps: [
      {
        id: 'gap_demo_1',
        title: 'AI-Included Tier Under $12/seat White Space',
        summary:
          'Every major player now charges $20–$25/user/mo once AI automation is included, leaving 5–30 person startups priced out.',
        actionableDetail:
          'Launch an all-inclusive $10/user/mo Startup Pro plan with zero AI add-on taxes and transparent usage limits.',
        priority: 'HIGH',
        citations: [
          {
            competitorName: 'ClickUp',
            reference: 'Business ($14/mo) + Brain AI ($7/mo) = $21/user/mo effective cost',
            changeId: 'chg_clickup_1',
          },
          {
            competitorName: 'Asana',
            reference: 'AI Studio removed from Starter and gated to $24.99/mo Advanced',
            changeId: 'chg_asana_2',
          },
        ],
      },
      {
        id: 'gap_demo_2',
        title: 'Free Git & Developer Workflow Onboarding',
        summary:
          'Seed-stage engineering squads under 15 seats lost free GitHub sync on Linear and lost 5 free seats on Asana.',
        actionableDetail:
          'Offer unlimited GitHub/GitLab PR linking and up to 15 seats on the Free tier to capture bottom-up developer adoption.',
        priority: 'HIGH',
        citations: [
          {
            competitorName: 'Linear',
            reference: 'Free tier capped at 150 active issues & GitHub sync moved to Standard',
            changeId: 'chg_linear_2',
          },
          {
            competitorName: 'Asana',
            reference: 'Personal free plan reduced from 15 to 10 teammates',
            changeId: 'chg_asana_1',
          },
        ],
      },
    ],
    competitiveThreats: [
      {
        id: 'threat_demo_1',
        title: 'Linear Expanding Into Customer Feedback & Triage',
        summary:
          'Linear is moving upstream from issue tracking into customer request intake and autonomous AI triage.',
        actionableDetail:
          'Avoid competing head-to-head on keyboard speed alone; differentiate via cross-functional PM + engineering context and automated release briefs.',
        priority: 'HIGH',
        citations: [
          {
            competitorName: 'Linear',
            reference: 'Plus tier ($16/mo) added Customer Requests & AI Issue Triage',
            changeId: 'chg_linear_1',
          },
          {
            competitorName: 'Linear',
            reference: 'Positioning shifted to autonomous issue triage & customer-driven roadmaps',
            changeId: 'chg_linear_3',
          },
        ],
      },
      {
        id: 'threat_demo_2',
        title: 'ClickUp All-in-One Consolidation Pitch',
        summary:
          'ClickUp bundles docs, chat, and workspace search to pitch CFOs on consolidating 3–4 SaaS tools.',
        actionableDetail:
          'Target teams frustrated by ClickUp bloat by emphasizing 5-minute setup and zero-configuration workflows.',
        priority: 'MEDIUM',
        citations: [
          {
            competitorName: 'ClickUp',
            reference: 'Positioning as converged AI workspace for mid-market PMO teams',
            changeId: 'chg_clickup_2',
          },
        ],
      },
    ],
    recommendedCounterMoves: [
      {
        id: 'move_demo_1',
        title: 'Ship 1-Click Linear & Asana Importer + "No AI Tax" Landing Page',
        summary:
          'Capture teams hitting Linear’s 150-issue Free cliff or Asana’s $24.99 AI paywall with frictionless migration.',
        actionableDetail:
          'Build an interactive pricing calculator comparing $10/seat all-in vs. ClickUp ($21) and Asana ($24.99) and promote a 60-second Linear JSON/API importer.',
        priority: 'HIGH',
        citations: [
          {
            competitorName: 'Linear',
            reference: '150 active issues cap on Free + $16/mo Plus hike',
            changeId: 'chg_linear_2',
          },
          {
            competitorName: 'Asana',
            reference: 'AI Studio gated behind $24.99/user/mo Advanced',
            changeId: 'chg_asana_2',
          },
        ],
      },
      {
        id: 'move_demo_2',
        title: 'Include Native GitHub Sync + AI Triage in Entry Paid Tier',
        summary:
          'Make AI triage and PR automation table-stakes rather than a gated enterprise upsell.',
        actionableDetail:
          'Bundle automated PR-to-issue linking and AI sprint summaries in both Free (for small squads) and $10/mo Standard.',
        priority: 'MEDIUM',
        citations: [
          {
            competitorName: 'Linear',
            reference: 'GitHub sync gated out of Free tier',
            changeId: 'chg_linear_2',
          },
          {
            competitorName: 'ClickUp',
            reference: 'Brain AI add-on increased to $7/user/mo',
            changeId: 'chg_clickup_1',
          },
        ],
      },
    ],
  };

  return {
    competitors,
    changes,
    strategicBrief,
    lastUpdated: todayIso,
  };
}
