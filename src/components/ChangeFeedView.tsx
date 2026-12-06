import { useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, Search } from 'lucide-react';
import type { ChangeLog, ChangeSeverity, CompetitorRecord } from '../types.ts';
import { formatDateTime, isSafeHttpUrl } from '../utils/format.ts';
import { SeverityBadge } from './SeverityBadge.tsx';

interface ChangeFeedViewProps {
  changes: ChangeLog[];
  competitors: CompetitorRecord[];
  highlightedChangeId?: string | null;
  onNavigateOverview: () => void;
}

type SeverityFilter = 'ALL' | ChangeSeverity;

export function ChangeFeedView({
  changes,
  competitors,
  highlightedChangeId,
  onNavigateOverview,
}: ChangeFeedViewProps) {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('ALL');
  const [competitorFilter, setCompetitorFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const counts = useMemo(() => {
    return {
      ALL: changes.length,
      HIGH: changes.filter((c) => c.severity === 'HIGH').length,
      MEDIUM: changes.filter((c) => c.severity === 'MEDIUM').length,
      LOW: changes.filter((c) => c.severity === 'LOW').length,
    };
  }, [changes]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return changes.filter((ch) => {
      if (severityFilter !== 'ALL' && ch.severity !== severityFilter) return false;
      if (competitorFilter !== 'ALL' && ch.competitorId !== competitorFilter) return false;
      if (q) {
        const text = [
          ch.competitorName,
          ch.title,
          ch.category,
          ch.beforeValue,
          ch.afterValue,
          ch.impactAnalysis,
        ]
          .join(' ')
          .toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [changes, severityFilter, competitorFilter, searchQuery]);

  if (changes.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
          No competitor changes logged yet
        </h2>
        <p className="mt-1.5 max-w-md mx-auto text-sm text-slate-600 dark:text-slate-400">
          Changes appear automatically when a competitor is scanned a second time, when you run “Simulate Market Change”, or when you load the historical demo dataset.
        </p>
        <button
          type="button"
          onClick={onNavigateOverview}
          className="mt-4 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors"
        >
          Return to Overview
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
          {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as SeverityFilter[]).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                severityFilter === sev
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {sev} ({counts[sev]})
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-lg">
          <select
            aria-label="Filter by competitor"
            value={competitorFilter}
            onChange={(e) => setCompetitorFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All competitors</option>
            {competitors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search diffs..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Chronological Diff Timeline */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No changes match the selected filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((chg) => {
            const isHighlighted = highlightedChangeId === chg.id;
            return (
              <article
                key={chg.id}
                id={chg.id}
                className={`bg-white dark:bg-slate-900 border rounded-xl p-5 transition-colors ${
                  isHighlighted
                    ? 'border-blue-500 ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <SeverityBadge severity={chg.severity} />
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {chg.competitorName}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                      {chg.category}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span>{formatDateTime(chg.timestamp)}</span>
                    {isSafeHttpUrl(chg.sourceUrl) && (
                      <a
                        href={chg.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-sans"
                      >
                        Source
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                <h3 className="mt-3 text-base font-display font-semibold text-slate-900 dark:text-slate-50">
                  {chg.title}
                </h3>

                {/* Before vs After Diff Block */}
                <div className="mt-3 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-stretch gap-2.5">
                  <div className="min-w-0 p-3 rounded-lg bg-red-50/80 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/60">
                    <div className="text-[11px] font-mono font-semibold text-red-700 dark:text-red-400">
                      Before
                    </div>
                    <div className="mt-1 text-xs font-mono text-red-900 dark:text-red-200 leading-relaxed break-words">
                      {chg.beforeValue}
                    </div>
                  </div>

                  <div className="hidden md:flex items-center justify-center text-slate-400">
                    <ArrowRight className="w-4 h-4" />
                  </div>

                  <div className="min-w-0 p-3 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60">
                    <div className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      After
                    </div>
                    <div className="mt-1 text-xs font-mono text-emerald-900 dark:text-emerald-200 leading-relaxed break-words">
                      {chg.afterValue}
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Strategic Impact:{' '}
                  </span>
                  {chg.impactAnalysis}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
