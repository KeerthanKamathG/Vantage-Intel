import type { CompetitorRecord, PricingTier, StrategicBrief } from '../types.ts';

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function isSafeHttpUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isUnlistedPrice(val: string | undefined): boolean {
  if (!val) return true;
  const lower = val.trim().toLowerCase();
  return lower === 'n/a' || lower === 'none' || lower.startsWith('not listed');
}

function pickCleanTierPrice(tier: PricingTier): string {
  const m = tier.monthly_price?.trim() ?? '';
  const a = tier.annual_price?.trim() ?? '';

  if (!isUnlistedPrice(m)) return m;
  if (!isUnlistedPrice(a)) return a;

  // If both are marked "Not listed (...)", extract an embedded currency figure if present (e.g. ₹5,500 or $49)
  const combined = `${m} ${a}`;
  const currencyMatch = combined.match(/([₹$€£]\s?\d[\d,.]*(?:\s*\/\s*\w+)?)/);
  if (currencyMatch) return currencyMatch[1];

  return 'One-time / Custom';
}

export function deriveMatrixPrices(tiers: PricingTier[]): {
  startingPrice: string;
  proTierPrice: string;
  proTierName: string;
} {
  if (!tiers || tiers.length === 0) {
    return { startingPrice: 'Not listed', proTierPrice: 'Not listed', proTierName: '—' };
  }

  const first = tiers[0];
  const startingPrice = !isUnlistedPrice(first.annual_price)
    ? first.annual_price
    : pickCleanTierPrice(first);

  // Pick a mid/pro tier (prefer tier named Pro/Plus/Standard/Starter/Business/Growth, else second or third tier)
  const paidTiers = tiers.filter(
    (t) =>
      !t.monthly_price.startsWith('$0') &&
      !t.annual_price.startsWith('$0') &&
      !t.tier_name.toLowerCase().includes('free') &&
      !t.tier_name.toLowerCase().includes('personal') &&
      !t.monthly_price.toLowerCase().includes('custom')
  );

  const preferredPro =
    paidTiers.find((t) => /pro|plus|business|growth|advanced/i.test(t.tier_name)) ??
    paidTiers[1] ??
    paidTiers[0] ??
    tiers[1] ??
    tiers[0];

  const proTierPrice = pickCleanTierPrice(preferredPro);

  return {
    startingPrice,
    proTierPrice,
    proTierName: preferredPro.tier_name,
  };
}

export function buildMarkdownReport(
  brief: StrategicBrief,
  competitors: CompetitorRecord[]
): string {
  const legacyBrief = brief as StrategicBrief & { executiveSummary?: string };
  const verdict = brief.executiveVerdict || legacyBrief.executiveSummary || '';

  const lines: string[] = [
    '# Vantage Intel — Competitive Strategy Brief',
    '',
    `Generated: ${formatDateTime(brief.generatedAt)}`,
    `Startup Context: ${brief.startupContext}`,
    `Tracked Competitors: ${competitors.map((c) => c.name).join(', ')}`,
    '',
    '## Executive Verdict',
    verdict,
    '',
  ];

  const appendSection = (heading: string, items: StrategicBrief['positioningAndPricingGaps']) => {
    lines.push(heading);
    for (const item of items) {
      const legacyItem = item as typeof item & {
        summary?: string;
        actionableDetail?: string;
        priority?: string;
      };
      const impact = item.impact_score || legacyItem.priority || 'High Impact';
      const signal = item.signal || legacyItem.summary || '';
      const action = item.action || legacyItem.actionableDetail || '';
      const evidence = item.evidence_tag || '';

      lines.push(`### [${impact}] ${item.title}`);
      if (signal) lines.push(`- **Signal:** ${signal}`);
      if (action) lines.push(`- **Move:** ${action}`);
      if (evidence) lines.push(`- **Evidence:** ${evidence}`);
      lines.push('');
    }
  };

  appendSection('## 1. Market Gaps', brief.positioningAndPricingGaps);
  appendSection('## 2. Competitive Threats', brief.competitiveThreats);
  appendSection('## 3. Counter-Moves', brief.recommendedCounterMoves);

  return lines.join('\n');
}
