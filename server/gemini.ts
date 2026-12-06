import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'node:crypto';
import type {
  ChangeCategory,
  ChangeLog,
  ChangeSeverity,
  CompetitorProfile,
  CompetitorRecord,
  StrategicBrief,
} from '../src/types.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
let searchGroundingBlockedUntil = 0;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function toReadableGeminiError(err: unknown): Error {
  const msg = String((err as Error)?.message ?? 'Gemini API request failed');
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('"code":429')) {
    return new Error(
      'Gemini API rate limit reached (429). Please wait a moment and try again, or check your API quota in Settings > Secrets.'
    );
  }
  if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('"code":403')) {
    return new Error(
      'Gemini API key permission denied or invalid. Please check your GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  return err instanceof Error ? err : new Error(msg);
}

function isTransientOrRateLimit(err: unknown): boolean {
  const msg = String((err as Error)?.message ?? '');
  const status = (err as { status?: number })?.status;
  return (
    status === 429 ||
    (status !== undefined && status >= 500) ||
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('UNAVAILABLE')
  );
}

async function withModelRetry<T>(fn: (model: string) => Promise<T>): Promise<T> {
  const plan = [
    { model: GEMINI_MODEL, waitBeforeMs: 0 },
    { model: GEMINI_MODEL, waitBeforeMs: 1400 },
    { model: GEMINI_FALLBACK_MODEL, waitBeforeMs: 600 },
    { model: GEMINI_FALLBACK_MODEL, waitBeforeMs: 2000 },
  ];

  let lastError: unknown;
  for (const step of plan) {
    if (step.waitBeforeMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, step.waitBeforeMs));
    }
    try {
      return await fn(step.model);
    } catch (err: unknown) {
      lastError = err;
      if (!isTransientOrRateLimit(err)) {
        throw toReadableGeminiError(err);
      }
    }
  }
  throw toReadableGeminiError(lastError);
}

const CompetitorProfileSchema = {
  type: Type.OBJECT,
  properties: {
    competitor_name: {
      type: Type.STRING,
      description: 'Official brand or product name of the competitor.',
    },
    tagline_and_positioning: {
      type: Type.STRING,
      description: 'Primary headline, value proposition, and market positioning statement.',
    },
    target_audience: {
      type: Type.STRING,
      description: 'Ideal customer profile, team sizes, and buyer personas targeted.',
    },
    pricing_tiers: {
      type: Type.ARRAY,
      description: 'All detected pricing plans/tiers in ascending order from free/starter to enterprise.',
      items: {
        type: Type.OBJECT,
        properties: {
          tier_name: {
            type: Type.STRING,
            description: 'Name of the pricing tier (e.g. Free, Starter, Pro, Business, Enterprise).',
          },
          monthly_price: {
            type: Type.STRING,
            description: 'Short monthly or one-time price label only (max 25 chars, e.g. "$15/user/mo", "₹5,500 one-time", "$0", "Custom", or "Not listed"). Do not put long explanations here.',
          },
          annual_price: {
            type: Type.STRING,
            description: 'Short annual price label only (max 25 chars, e.g. "$12/user/mo", "$0", "Custom", or "Not listed"). Put duration/notes in key_features.',
          },
          key_features: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Concrete usage limits, quotas, and flagship features included in this tier.',
          },
        },
        required: ['tier_name', 'monthly_price', 'annual_price', 'key_features'],
      },
    },
    core_differentiators: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Key product moats, architectural advantages, or unique capabilities emphasized.',
    },
  },
  required: [
    'competitor_name',
    'tagline_and_positioning',
    'target_audience',
    'pricing_tiers',
    'core_differentiators',
  ],
};

export async function extractCompetitorProfile(
  sourceText: string,
  sourceUrl: string,
  hintName?: string
): Promise<CompetitorProfile> {
  const ai = getGeminiClient();

  const prompt = [
    `Analyze the following competitor webpage text extracted from: ${sourceUrl}`,
    hintName ? `Known competitor name hint: ${hintName}` : '',
    '',
    'Extract an accurate, structured competitor intelligence profile. Preserve exact numbers, currency prices, seat/item quotas, and feature names found in the text. Keep monthly_price and annual_price strictly concise (e.g. "$15/mo", "₹5,500 one-time", "Not listed", "Custom") without parenthetical prose; put extra duration or billing conditions inside key_features. Do not invent fake tiers.',
    '',
    '--- PAGE TEXT START ---',
    sourceText.slice(0, 26000),
    '--- PAGE TEXT END ---',
  ]
    .filter(Boolean)
    .join('\n');

  const response = await withModelRetry((model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a senior SaaS competitive intelligence analyst. Extract factual pricing, limits, audience, and product positioning strictly from the provided source text.',
        responseMimeType: 'application/json',
        responseSchema: CompetitorProfileSchema,
      },
    })
  );

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('Gemini returned an empty extraction response.');
  }

  const parsed = JSON.parse(rawJson) as CompetitorProfile;
  return {
    competitor_name: parsed.competitor_name || hintName || 'Unknown Competitor',
    tagline_and_positioning: parsed.tagline_and_positioning || 'Not specified on page',
    target_audience: parsed.target_audience || 'General SaaS teams',
    pricing_tiers: Array.isArray(parsed.pricing_tiers) ? parsed.pricing_tiers : [],
    core_differentiators: Array.isArray(parsed.core_differentiators)
      ? parsed.core_differentiators
      : [],
  };
}

export async function researchCompetitorProfileByUrl(params: {
  sourceUrl: string;
  partialText?: string;
  blockReason: string;
  hintName?: string;
}): Promise<CompetitorProfile> {
  const ai = getGeminiClient();
  const { sourceUrl, partialText, blockReason, hintName } = params;

  const prompt = [
    `The user wants competitive intelligence for the public company/product at: ${sourceUrl}`,
    hintName ? `Company name hint: ${hintName}` : '',
    `Direct HTML scraping encountered an access barrier (${blockReason}).`,
    partialText?.trim()
      ? `\nPartial metadata retrieved before access barrier:\n--- PARTIAL METADATA ---\n${partialText.slice(0, 3500)}\n--- END PARTIAL METADATA ---`
      : '',
    '',
    'Using the domain, partial metadata, and verified public product & pricing knowledge for this company:',
    '- Identify the official company/product name, core tagline & positioning, and target audience.',
    '- Provide accurate publicly known pricing tiers or monetization tiers (e.g., "Free (Ad-supported)", "$0", "$14.99/mo", "Custom", or "Not listed"). Keep monthly_price and annual_price strictly concise (max 25 chars).',
    '- List concrete core differentiators and key features.',
    '- Do NOT fabricate non-existent prices; use "Not listed" or "Custom" whenever pricing is private, enterprise-negotiated, or usage/auction-based.',
  ]
    .filter(Boolean)
    .join('\n');

  const response = await withModelRetry((model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a senior market & SaaS competitive intelligence analyst. Build an accurate, structured CompetitorProfile for the given domain without fabricating pricing.',
        responseMimeType: 'application/json',
        responseSchema: CompetitorProfileSchema,
      },
    })
  );

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('Gemini returned an empty web intelligence response.');
  }

  const parsed = JSON.parse(rawJson) as CompetitorProfile;
  return {
    competitor_name: parsed.competitor_name || hintName || 'Unknown Competitor',
    tagline_and_positioning: parsed.tagline_and_positioning || 'Public positioning overview',
    target_audience: parsed.target_audience || 'General users and businesses',
    pricing_tiers: Array.isArray(parsed.pricing_tiers) ? parsed.pricing_tiers : [],
    core_differentiators: Array.isArray(parsed.core_differentiators)
      ? parsed.core_differentiators
      : [],
  };
}

interface RawDetectedChange {
  severity: ChangeSeverity;
  category: ChangeCategory;
  title: string;
  beforeValue: string;
  afterValue: string;
  impactAnalysis: string;
}

const ChangeDetectionSchema = {
  type: Type.OBJECT,
  properties: {
    changes: {
      type: Type.ARRAY,
      description: 'List of meaningful commercial, feature, audience, or positioning differences.',
      items: {
        type: Type.OBJECT,
        properties: {
          severity: {
            type: Type.STRING,
            enum: ['HIGH', 'MEDIUM', 'LOW'],
            description:
              'HIGH: Price increase/decrease, free tier removal/major cap, or feature gated to higher tier. MEDIUM: New major feature added/removed or target audience shift. LOW: Minor copy or tagline tweak.',
          },
          category: {
            type: Type.STRING,
            enum: [
              'Pricing',
              'Feature Gating',
              'Free Tier',
              'Feature Launch',
              'Audience Shift',
              'Positioning & Copy',
            ],
          },
          title: {
            type: Type.STRING,
            description: 'Short, concrete summary of the change (max 10 words).',
          },
          beforeValue: {
            type: Type.STRING,
            description: 'Exact previous state (e.g. "Pro Plan: $12/user/mo").',
          },
          afterValue: {
            type: Type.STRING,
            description: 'Exact new state (e.g. "Pro Plan: $15/user/mo").',
          },
          impactAnalysis: {
            type: Type.STRING,
            description: 'Why this shift matters strategically to an early-stage startup competitor.',
          },
        },
        required: [
          'severity',
          'category',
          'title',
          'beforeValue',
          'afterValue',
          'impactAnalysis',
        ],
      },
    },
  },
  required: ['changes'],
};

export async function detectProfileChanges(params: {
  competitorId: string;
  competitorName: string;
  sourceUrl: string;
  previousProfile: CompetitorProfile;
  newProfile: CompetitorProfile;
  previousSnapshotId: string;
  newSnapshotId: string;
  timestamp: string;
}): Promise<ChangeLog[]> {
  const ai = getGeminiClient();

  const prompt = [
    `Compare two sequential snapshots of "${params.competitorName}" and identify every meaningful commercial, pricing, feature, audience, or messaging change.`,
    '',
    'CLASSIFICATION RUBRIC (STRICT):',
    '- HIGH: Any price increase or decrease, free tier removal or quota reduction, or moving an existing feature into a higher-priced tier (feature gating).',
    '- MEDIUM: New major capability/module added or removed, or a clear shift in target audience/buyer persona.',
    '- LOW: Minor tagline, headline, or marketing copy refinement with no commercial or feature impact.',
    '',
    'Ignore trivial wording variations that mean the exact same thing (e.g. "$10/mo" vs "$10 / month"). Only report genuine changes, with exact Before and After strings.',
    '',
    'PREVIOUS SNAPSHOT JSON:',
    JSON.stringify(params.previousProfile, null, 2),
    '',
    'NEW SNAPSHOT JSON:',
    JSON.stringify(params.newProfile, null, 2),
  ].join('\n');

  const response = await withModelRetry((model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'You are a precision change-detection engine for SaaS pricing and product intelligence. Output exact Before and After diffs.',
        responseMimeType: 'application/json',
        responseSchema: ChangeDetectionSchema,
      },
    })
  );

  const rawJson = (response.text ?? '{"changes":[]}').trim();
  const parsed = JSON.parse(rawJson) as { changes?: RawDetectedChange[] };
  const items = Array.isArray(parsed.changes) ? parsed.changes : [];

  return items.map((item) => ({
    id: `chg_${crypto.randomUUID().slice(0, 8)}`,
    competitorId: params.competitorId,
    competitorName: params.competitorName,
    timestamp: params.timestamp,
    sourceUrl: params.sourceUrl,
    severity: item.severity,
    category: item.category,
    title: item.title,
    beforeValue: item.beforeValue,
    afterValue: item.afterValue,
    impactAnalysis: item.impactAnalysis,
    previousSnapshotId: params.previousSnapshotId,
    newSnapshotId: params.newSnapshotId,
  }));
}

const StrategyInsightItemSchema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Bold 4-6 word action headline (e.g. "Capture the $10/mo Solo-Founder Gap").',
    },
    impact_score: {
      type: Type.STRING,
      enum: ['High Impact', 'Medium Impact', 'Quick Win'],
      description: 'Expected strategic leverage for an early-stage startup.',
    },
    signal: {
      type: Type.STRING,
      description: '1 short sentence (max 15 words) stating the exact competitor evidence or diff.',
    },
    action: {
      type: Type.STRING,
      description: '1 short sentence (max 15 words) stating the exact strategic move to execute.',
    },
    evidence_tag: {
      type: Type.STRING,
      description: 'Compact citation tag (max 6 words, e.g. "ClickUp: Pro $12 → $15" or "Linear: Free cap 250 → 150").',
    },
  },
  required: ['title', 'impact_score', 'signal', 'action', 'evidence_tag'],
};

const StrategicBriefSchema = {
  type: Type.OBJECT,
  properties: {
    executiveVerdict: {
      type: Type.STRING,
      description: 'Single punchy sentence (max 20 words) summarizing the biggest competitive shift right now.',
    },
    positioningAndPricingGaps: {
      type: Type.ARRAY,
      items: StrategyInsightItemSchema,
      description: 'Top 3 underserved segments or pricing white spaces uncovered.',
    },
    competitiveThreats: {
      type: Type.ARRAY,
      items: StrategyInsightItemSchema,
      description: 'Top 3 aggressive competitor moves requiring defensive product or GTM action.',
    },
    recommendedCounterMoves: {
      type: Type.ARRAY,
      items: StrategyInsightItemSchema,
      description: 'Top 3 concrete, high-leverage product and GTM counter-moves for an early-stage startup.',
    },
  },
  required: [
    'executiveVerdict',
    'positioningAndPricingGaps',
    'competitiveThreats',
    'recommendedCounterMoves',
  ],
};

export async function generateStrategicBrief(
  competitors: CompetitorRecord[],
  changes: ChangeLog[],
  startupContext: string
): Promise<StrategicBrief> {
  const ai = getGeminiClient();

  const compactProfiles = competitors.map((c) => ({
    name: c.name,
    sourceUrl: c.sourceUrl,
    updatedAt: c.updatedAt,
    profile: c.latestProfile,
  }));

  const compactChanges = changes.slice(0, 25).map((ch) => ({
    competitorName: ch.competitorName,
    severity: ch.severity,
    category: ch.category,
    title: ch.title,
    before: ch.beforeValue,
    after: ch.afterValue,
    timestamp: ch.timestamp,
  }));

  const prompt = [
    `STARTUP CONTEXT: ${startupContext}`,
    '',
    'COMPETITOR PROFILES:',
    JSON.stringify(compactProfiles, null, 2),
    '',
    'RECENT DETECTED CHANGES:',
    JSON.stringify(compactChanges, null, 2),
    '',
    'STRICT OUTPUT RULES (ZERO WALLS OF TEXT):',
    '1. executiveVerdict: EXACTLY 1 punchy sentence (<= 20 words) summarizing the biggest market shift.',
    '2. Return EXACTLY 3 items in positioningAndPricingGaps, 3 items in competitiveThreats, and 3 items in recommendedCounterMoves.',
    '3. Every item must have:',
    '   - title: 4-6 word action headline',
    '   - impact_score: "High Impact" | "Medium Impact" | "Quick Win"',
    '   - signal: 1 crisp sentence (<= 15 words) citing exact competitor data/diff',
    '   - action: 1 crisp sentence (<= 15 words) stating the concrete move',
    '   - evidence_tag: short label like "ClickUp: Pro $12 → $15" or "Linear: Free 250 → 150"',
  ].join('\n');

  const response = await withModelRetry((model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an executive startup strategist inspired by Linear and Stripe clarity. Write ultra-crisp, scannable micro-copy grounded in exact competitor pricing and diffs. Never write multi-sentence paragraphs.',
        responseMimeType: 'application/json',
        responseSchema: StrategicBriefSchema,
      },
    })
  );

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('Gemini returned an empty strategy response.');
  }

  interface RawPlayItem {
    title: string;
    impact_score: 'High Impact' | 'Medium Impact' | 'Quick Win';
    signal: string;
    action: string;
    evidence_tag: string;
  }

  interface RawStrategyResponse {
    executiveVerdict: string;
    positioningAndPricingGaps: RawPlayItem[];
    competitiveThreats: RawPlayItem[];
    recommendedCounterMoves: RawPlayItem[];
  }

  const parsed = JSON.parse(rawJson) as RawStrategyResponse;

  const findMatchingChangeId = (tag: string, signal: string): string | undefined => {
    const haystack = `${tag} ${signal}`.toLowerCase();
    const match = changes.find((c) => {
      const compMatch = haystack.includes(c.competitorName.toLowerCase());
      if (!compMatch) return false;
      const titleTokens = c.title
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 4);
      const afterTokens = c.afterValue
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 3);
      return (
        titleTokens.some((tok) => haystack.includes(tok)) ||
        afterTokens.some((tok) => haystack.includes(tok))
      );
    });
    return (
      match?.id ??
      changes.find((c) => haystack.includes(c.competitorName.toLowerCase()))?.id
    );
  };

  const mapItems = (items: RawPlayItem[] | undefined, prefix: string) =>
    (Array.isArray(items) ? items : []).slice(0, 3).map((item, idx) => ({
      id: `${prefix}_${idx}_${crypto.randomUUID().slice(0, 6)}`,
      title: item.title,
      impact_score: item.impact_score || 'High Impact',
      signal: item.signal,
      action: item.action,
      evidence_tag: item.evidence_tag,
      changeId: findMatchingChangeId(item.evidence_tag || '', item.signal || ''),
    }));

  return {
    id: `brief_${crypto.randomUUID().slice(0, 8)}`,
    generatedAt: new Date().toISOString(),
    startupContext,
    executiveVerdict: parsed.executiveVerdict,
    positioningAndPricingGaps: mapItems(parsed.positioningAndPricingGaps, 'gap'),
    competitiveThreats: mapItems(parsed.competitiveThreats, 'threat'),
    recommendedCounterMoves: mapItems(parsed.recommendedCounterMoves, 'move'),
  };
}

export function buildSimulatedMarketUpdateText(competitor: CompetitorRecord): {
  simulatedText: string;
  scenarioLabel: string;
} {
  const profile = competitor.latestProfile;
  const variant = competitor.snapshots.length % 3;

  const bumpPrice = (priceStr: string, delta: number): string => {
    const match = priceStr.match(/\$(\d+(?:\.\d+)?)/);
    if (!match) return priceStr;
    const current = parseFloat(match[1]);
    if (current === 0) return priceStr;
    const next = Number.isInteger(current) ? Math.round(current + delta) : (current + delta).toFixed(2);
    return priceStr.replace(`$${match[1]}`, `$${next}`);
  };

  if (variant === 0) {
    // Scenario A: Paid tier price increase + SAML/AI feature gating to higher tier
    const updatedTiers = profile.pricing_tiers.map((tier, idx) => {
      const isFree = tier.monthly_price.includes('$0') || tier.tier_name.toLowerCase().includes('free') || tier.tier_name.toLowerCase().includes('personal');
      if (isFree) {
        return {
          ...tier,
          key_features: [
            ...tier.key_features.slice(0, 2),
            'Strict 5-member workspace cap (reduced limit)',
            'Community forum support only',
          ],
        };
      }
      if (idx === 1 || idx === 2) {
        return {
          ...tier,
          monthly_price: bumpPrice(tier.monthly_price, 4),
          annual_price: bumpPrice(tier.annual_price, 3),
          key_features: [
            ...tier.key_features.filter((f) => !f.toLowerCase().includes('sso')),
            'AI Workflow Copilot (100 runs/mo cap)',
          ],
        };
      }
      return {
        ...tier,
        key_features: [
          ...tier.key_features,
          'SAML SSO & Audit Logs (Moved to Enterprise-only)',
          'Unlimited AI Agent Automation & Dedicated VPC',
        ],
      };
    });

    const lines = [
      `${profile.competitor_name} — Official Pricing & Plans`,
      `Positioning: ${profile.tagline_and_positioning} Now built with Autonomous AI Agents for scaling organizations.`,
      `Target Audience: ${profile.target_audience} with expanding enterprise governance requirements.`,
      '',
      'PRICING TIERS:',
      ...updatedTiers.map(
        (t) =>
          `- Tier: ${t.tier_name} | Monthly: ${t.monthly_price} | Annual: ${t.annual_price} | Features: ${t.key_features.join('; ')}`
      ),
      '',
      'CORE DIFFERENTIATORS:',
      ...profile.core_differentiators,
      'Native AI Agent Execution with Enterprise Governance Controls',
    ];

    return {
      simulatedText: lines.join('\n'),
      scenarioLabel: 'Price Hike & Enterprise Feature Gating',
    };
  }

  if (variant === 1) {
    // Scenario B: Free tier removal / aggressive paid entry + new AI Analytics add-on
    const nonFreeTiers = profile.pricing_tiers.filter(
      (t) =>
        !t.monthly_price.includes('$0') &&
        !t.tier_name.toLowerCase().includes('free') &&
        !t.tier_name.toLowerCase().includes('personal')
    );

    const updatedTiers = [
      {
        tier_name: '14-Day Trial (Free Tier Sunset)',
        monthly_price: '$0 (14 days only, no permanent free plan)',
        annual_price: 'N/A',
        key_features: ['Full workspace preview for 14 days', 'Requires paid upgrade after trial'],
      },
      ...nonFreeTiers.map((t, i) =>
        i === 0
          ? {
              ...t,
              monthly_price: bumpPrice(t.monthly_price, 3),
              annual_price: bumpPrice(t.annual_price, 2),
              key_features: [...t.key_features, 'Automated Sprint Forecasting'],
            }
          : t
      ),
    ];

    const lines = [
      `${profile.competitor_name} — Updated Packaging`,
      `Positioning: ${profile.tagline_and_positioning}`,
      `Target Audience: Mid-market & high-velocity commercial teams (moving away from hobbyist free tier).`,
      '',
      'PRICING TIERS:',
      ...updatedTiers.map(
        (t) =>
          `- Tier: ${t.tier_name} | Monthly: ${t.monthly_price} | Annual: ${t.annual_price} | Features: ${t.key_features.join('; ')}`
      ),
      '',
      'CORE DIFFERENTIATORS:',
      ...profile.core_differentiators,
      'Automated Executive Forecasting & Workload Intelligence',
    ];

    return {
      simulatedText: lines.join('\n'),
      scenarioLabel: 'Free Tier Sunset & Mid-Market Pivot',
    };
  }

  // Scenario C: Competitive undercut / AI bundle launch
  const updatedTiers = profile.pricing_tiers.map((tier, idx) => {
    if (idx === 1) {
      return {
        ...tier,
        monthly_price: bumpPrice(tier.monthly_price, -2),
        annual_price: bumpPrice(tier.annual_price, -2),
        key_features: [
          ...tier.key_features,
          'Built-in AI Meeting Summaries & Auto-Triage included free',
        ],
      };
    }
    return tier;
  });

  const lines = [
    `${profile.competitor_name} — Spring Release Pricing`,
    `Positioning: Faster, AI-native execution at startup-friendly pricing.`,
    `Target Audience: Early-stage startups, product engineering squads, and lean growth teams.`,
    '',
    'PRICING TIERS:',
    ...updatedTiers.map(
      (t) =>
        `- Tier: ${t.tier_name} | Monthly: ${t.monthly_price} | Annual: ${t.annual_price} | Features: ${t.key_features.join('; ')}`
    ),
    '',
    'CORE DIFFERENTIATORS:',
    ...profile.core_differentiators,
    'Zero-cost AI triage bundled into entry paid plans',
  ];

  return {
    simulatedText: lines.join('\n'),
    scenarioLabel: 'Startup Price Undercut & AI Bundle',
  };
}

export interface DiscoveredCompetitorDraft {
  source_url: string;
  grounded_summary: string;
  profile: CompetitorProfile;
}

const DiscoveredCompetitorsSchema = {
  type: Type.OBJECT,
  properties: {
    competitors: {
      type: Type.ARRAY,
      description: '3 real direct competitors with verified official URLs and structured profiles.',
      items: {
        type: Type.OBJECT,
        properties: {
          source_url: {
            type: Type.STRING,
            description: 'Official website or pricing page HTTPS URL of this competitor.',
          },
          grounded_summary: {
            type: Type.STRING,
            description: 'Concise factual summary of findings from search results.',
          },
          profile: CompetitorProfileSchema,
        },
        required: ['source_url', 'grounded_summary', 'profile'],
      },
    },
  },
  required: ['competitors'],
};

export async function discoverCompetitorsForCompany(params: {
  targetProfile: CompetitorProfile;
  targetUrl: string;
  excludeNames: string[];
}): Promise<DiscoveredCompetitorDraft[]> {
  const ai = getGeminiClient();
  const { targetProfile, targetUrl, excludeNames } = params;

  const researchPrompt = [
    `Find 3 real, currently active direct competitors to "${targetProfile.competitor_name}" (${targetUrl}).`,
    `Company positioning: ${targetProfile.tagline_and_positioning}`,
    `Target audience: ${targetProfile.target_audience}`,
    `Current offerings/pricing: ${JSON.stringify(targetProfile.pricing_tiers)}`,
    excludeNames.length > 0 ? `Do NOT include these already-tracked names: ${excludeNames.join(', ')}.` : '',
    '',
    'Search the web to identify 3 genuine direct competitors serving the same customer segment, niche, and geography.',
    'For each competitor, report:',
    '1. Exact brand name and official website URL (https://...)',
    '2. Tagline and market positioning',
    '3. Target audience / ideal customer profile',
    '4. Publicly listed pricing tiers, course/plan fees, or starting price (keep price labels concise; mark "Not listed" or "Custom" if private)',
    '5. Key differentiators and flagship features.',
  ]
    .filter(Boolean)
    .join('\n');

  // Step 1: Try Google Search Grounding (cached cooldown if search tool quota is blocked)
  let searchNotes = '';
  let groundedUrls: string[] = [];

  if (Date.now() > searchGroundingBlockedUntil) {
    try {
      const searchResponse = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: researchPrompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });
      searchNotes = (searchResponse.text ?? '').trim();
      const groundingChunks =
        searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      groundedUrls = groundingChunks
        .map((chunk) => {
          const web = (chunk as { web?: { uri?: string; title?: string } }).web;
          return web?.uri ? `- ${web.title ?? 'Source'}: ${web.uri}` : '';
        })
        .filter(Boolean)
        .slice(0, 12);
    } catch (err) {
      // Avoid burning extra 429 requests on subsequent scans when search grounding quota is restricted
      if (isTransientOrRateLimit(err)) {
        searchGroundingBlockedUntil = Date.now() + 5 * 60 * 1000;
      }
      searchNotes = '';
    }
  }

  // Step 2: Convert grounded research (or direct domain research) into strict CompetitorProfile JSON objects
  const structPrompt = searchNotes
    ? [
        `Convert the following web-researched competitor findings for "${targetProfile.competitor_name}" into exactly 3 structured competitor records.`,
        'For source_url, use the official company domain/pricing URL (never use vertexaisearch.cloud.google.com redirect URLs; use the real company website URL).',
        'Keep monthly_price and annual_price strictly concise (e.g. "$15/mo", "₹5,500 one-time", "Not listed", "Custom").',
        '',
        'RESEARCH NOTES:',
        searchNotes,
        groundedUrls.length > 0 ? `\nGROUNDING SOURCES:\n${groundedUrls.join('\n')}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    : [
        researchPrompt,
        '',
        'Return exactly 3 real, well-known direct competitors with their real official website HTTPS URLs, concise pricing labels (mark "Not listed" or "Custom" if not publicly standardized), target audiences, and differentiators.',
      ].join('\n');

  const structResponse = await withModelRetry((model) =>
    ai.models.generateContent({
      model,
      contents: structPrompt,
      config: {
        systemInstruction:
          'You identify real market competitors and convert competitive research into clean, structured JSON profiles without fabricating prices.',
        responseMimeType: 'application/json',
        responseSchema: DiscoveredCompetitorsSchema,
      },
    })
  );

  const rawJson = (structResponse.text ?? '{"competitors":[]}').trim();
  const parsed = JSON.parse(rawJson) as { competitors?: DiscoveredCompetitorDraft[] };
  const list = Array.isArray(parsed.competitors) ? parsed.competitors : [];

  return list
    .filter(
      (item) =>
        item?.profile?.competitor_name &&
        item.profile.competitor_name.toLowerCase() !== targetProfile.competitor_name.toLowerCase()
    )
    .slice(0, 3);
}

export async function enrichDiscoveredProfilesBatch(
  items: Array<{ name: string; url: string; cleanText: string }>
): Promise<CompetitorProfile[]> {
  if (items.length === 0) return [];
  const ai = getGeminiClient();

  const sections = items
    .map(
      (item, idx) =>
        `=== COMPETITOR ${idx + 1}: ${item.name} (${item.url}) ===\n${item.cleanText.slice(0, 7000)}`
    )
    .join('\n\n');

  const prompt = [
    `Extract accurate structured CompetitorProfile JSON objects for the ${items.length} competitors below using their live webpage text.`,
    'Keep monthly_price and annual_price strictly concise (max 25 chars, e.g. "$15/mo", "₹5,500 one-time", "Not listed", "Custom"). Put extra details into key_features.',
    '',
    sections,
  ].join('\n');

  const response = await withModelRetry((model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'Extract accurate SaaS/product competitor profiles in the exact order provided.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            profiles: {
              type: Type.ARRAY,
              items: CompetitorProfileSchema,
            },
          },
          required: ['profiles'],
        },
      },
    })
  );

  const rawJson = (response.text ?? '{"profiles":[]}').trim();
  const parsed = JSON.parse(rawJson) as { profiles?: CompetitorProfile[] };
  return Array.isArray(parsed.profiles) ? parsed.profiles : [];
}


