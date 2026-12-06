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
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-10 text-center">
        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-zinc-50">
          Competitor Matrix is empty
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400">
          Scan a competitor pricing page or load the demo dataset from Overview to compare tiers side-by-side.
        </p>
        <button
          type="button"
          onClick={onNavigateOverview}
          className="mt-5 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0"
        >
          Go to Overview
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by competitor, tier, feature, or audience..."
            className="w-full pl-10 pr-3.5 py-2 text-xs rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="text-xs text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
          {filtered.length} of {competitors.length} tracked
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 text-xs font-medium tracking-wider uppercase text-slate-500 dark:text-zinc-400">
                <th className="py-3.5 px-6 min-w-[200px]">Competitor</th>
                <th className="py-3.5 px-4 min-w-[220px]">Target Audience</th>
                <th className="py-3.5 px-4 min-w-[140px]">Starting Price</th>
                <th className="py-3.5 px-4 min-w-[160px]">Pro / Mid Tier</th>
                <th className="py-3.5 px-4 min-w-[250px]">Key Features</th>
                <th className="py-3.5 px-4 min-w-[230px]">Differentiators</th>
                <th className="py-3.5 px-6 text-right min-w-[160px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-zinc-800 text-sm">
              {filtered.map((comp) => {
                const profile = comp.latestProfile;
                const prices = deriveMatrixPrices(profile.pricing_tiers);
                const topFeatures = profile.pricing_tiers
                  .flatMap((t) => t.key_features.slice(0, 2).map((f) => `${t.tier_name}: ${f}`))
                  .slice(0, 4);

                return (
                  <tr
                    key={comp.id}
                    className="align-top hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-5 px-6">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectCompetitor(comp)}
                          className="font-semibold text-slate-900 dark:text-zinc-100 hover:text-indigo-600 dark:hover:text-indigo-400 text-left"
                        >
                          {comp.name}
                        </button>
                        {isSafeHttpUrl(comp.sourceUrl) && (
                          <a
                            href={comp.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
                            title={comp.sourceUrl}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400 line-clamp-2">
                        {profile.tagline_and_positioning}
                      </p>
                      <div className="mt-2 text-[11px] font-mono text-slate-500 dark:text-zinc-400 tabular-nums">
                        {comp.isBaseline && (
                          <span className="font-sans font-medium text-indigo-700 dark:text-indigo-300 mr-1.5">
                            Baseline ·
                          </span>
                        )}
                        {comp.snapshots.length} scans · {formatShortDate(comp.updatedAt)}
                      </div>
                    </td>

                    <td className="py-5 px-4 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                      {profile.target_audience}
                    </td>

                    <td className="py-5 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100 tabular-nums max-w-[180px] break-words">
                      <div>{prices.startingPrice}</div>
                      <div className="mt-0.5 text-[11px] font-sans font-normal text-slate-500 dark:text-zinc-400 break-words">
                        {profile.pricing_tiers[0]?.tier_name ?? 'Entry'}
                      </div>
                    </td>

                    <td className="py-5 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100 tabular-nums max-w-[180px] break-words">
                      <div>{prices.proTierPrice}</div>
                      <div className="mt-0.5 text-[11px] font-sans font-normal text-slate-500 dark:text-zinc-400 break-words">
                        {prices.proTierName}
                      </div>
                    </td>

                    <td className="py-5 px-4">
                      <ul className="space-y-1 text-xs text-slate-600 dark:text-zinc-400">
                        {topFeatures.map((feat, idx) => (
                          <li key={idx} className="leading-snug">
                            • {feat}
                          </li>
                        ))}
                      </ul>
                    </td>

                    <td className="py-5 px-4">
                      <ul className="space-y-1 text-xs text-slate-600 dark:text-zinc-400">
                        {profile.core_differentiators.slice(0, 3).map((diff, idx) => (
                          <li key={idx} className="leading-snug">
                            • {diff}
                          </li>
                        ))}
                      </ul>
                    </td>

                    <td className="py-5 px-6 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDiscoverCompetitors(comp.id)}
                          className="p-2 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 disabled:opacity-50 transition-colors"
                          title={`Find competitors for ${comp.name}`}
                        >
                          <Compass className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectCompetitor(comp)}
                          className="p-2 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                          title="Inspect pricing tiers & snapshots"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onSimulateChange(comp.id)}
                          className="p-2 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50 transition-colors"
                          title={`Simulate market change for ${comp.name}`}
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDeleteCompetitor(comp.id)}
                          className="p-2 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 transition-colors"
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
