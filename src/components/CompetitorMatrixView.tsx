import { useMemo, useState } from 'react';
import { Compass, ExternalLink, Eye, Play, Search, Trash2 } from 'lucide-react';
import type { CompetitorRecord } from '../types.ts';
import { deriveMatrixPrices, formatShortDate, isSafeHttpUrl } from '../utils/format.ts';

interface CompetitorMatrixViewProps {
  competitors: CompetitorRecord[];
  isBusy: boolean;
  onInspectCompetitor: (competitor: CompetitorRecord) => void;
  onDiscoverCompetitors: (competitorId: string) => Promise<void>;
  onSimulateChange: (competitorId: string) => Promise<void>;
  onDeleteCompetitor: (competitorId: string) => Promise<void>;
  onNavigateOverview: () => void;
}

export function CompetitorMatrixView({
  competitors,
  isBusy,
  onInspectCompetitor,
  onDiscoverCompetitors,
  onSimulateChange,
  onDeleteCompetitor,
  onNavigateOverview,
}: CompetitorMatrixViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return competitors;
    return competitors.filter((c) => {
      const p = c.latestProfile;
      const haystack = [
        c.name,
        c.domain,
        p.tagline_and_positioning,
        p.target_audience,
        ...p.core_differentiators,
        ...p.pricing_tiers.flatMap((t) => [t.tier_name, ...t.key_features]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [competitors, searchQuery]);

  if (competitors.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
          Competitor Matrix is empty
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Scan a competitor pricing page or load the demo dataset from Overview to compare tiers side-by-side.
        </p>
        <button
          type="button"
          onClick={onNavigateOverview}
          className="mt-4 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors"
        >
          Go to Overview
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by competitor, feature, tier, or audience..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          Showing {filtered.length} of {competitors.length} competitors
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3.5 px-4 min-w-[180px]">Competitor</th>
                <th className="py-3.5 px-4 min-w-[220px]">Target Audience</th>
                <th className="py-3.5 px-4 min-w-[140px]">Starting Price</th>
                <th className="py-3.5 px-4 min-w-[160px]">Pro / Mid Tier Price</th>
                <th className="py-3.5 px-4 min-w-[260px]">Key Features &amp; Tiers</th>
                <th className="py-3.5 px-4 min-w-[240px]">Core Differentiators</th>
                <th className="py-3.5 px-4 text-right min-w-[150px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filtered.map((comp) => {
                const profile = comp.latestProfile;
                const prices = deriveMatrixPrices(profile.pricing_tiers);
                const topFeatures = profile.pricing_tiers
                  .flatMap((t) => t.key_features.slice(0, 2).map((f) => `${t.tier_name}: ${f}`))
                  .slice(0, 4);

                return (
                  <tr
                    key={comp.id}
                    className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectCompetitor(comp)}
                          className="font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 text-left"
                        >
                          {comp.name}
                        </button>
                        {isSafeHttpUrl(comp.sourceUrl) && (
                          <a
                            href={comp.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            title={comp.sourceUrl}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {profile.tagline_and_positioning}
                      </p>
                      <div className="mt-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {comp.isBaseline && (
                          <span className="font-sans font-medium text-blue-700 dark:text-blue-400 mr-1.5">
                            Baseline ·
                          </span>
                        )}
                        {comp.snapshots.length} snapshots · {formatShortDate(comp.updatedAt)}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {profile.target_audience}
                    </td>

                    <td className="py-4 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums max-w-[180px] break-words">
                      <div>{prices.startingPrice}</div>
                      <div className="mt-0.5 text-[11px] font-normal text-slate-500 dark:text-slate-400 break-words">
                        {profile.pricing_tiers[0]?.tier_name ?? 'Entry'}
                      </div>
                    </td>

                    <td className="py-4 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums max-w-[180px] break-words">
                      <div>{prices.proTierPrice}</div>
                      <div className="mt-0.5 text-[11px] font-normal text-slate-500 dark:text-slate-400 break-words">
                        {prices.proTierName}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {topFeatures.map((feat, idx) => (
                          <li key={idx} className="leading-snug">
                            • {feat}
                          </li>
                        ))}
                      </ul>
                    </td>

                    <td className="py-4 px-4">
                      <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                        {profile.core_differentiators.slice(0, 3).map((diff, idx) => (
                          <li key={idx} className="leading-snug">
                            • {diff}
                          </li>
                        ))}
                      </ul>
                    </td>

                    <td className="py-4 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDiscoverCompetitors(comp.id)}
                          className="p-2 rounded-lg border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 disabled:opacity-50"
                          title={`Find direct competitors for ${comp.name}`}
                        >
                          <Compass className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectCompetitor(comp)}
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Inspect full pricing tiers & snapshots"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onSimulateChange(comp.id)}
                          className="p-2 rounded-lg border border-amber-200 dark:border-amber-800/70 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50 disabled:opacity-50"
                          title={`Simulate market update for ${comp.name}`}
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDeleteCompetitor(comp.id)}
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50"
                          title={`Remove ${comp.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
