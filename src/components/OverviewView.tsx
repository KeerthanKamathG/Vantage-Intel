import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Database,
  FileText,
  Globe,
  Play,
} from 'lucide-react';
import type {
  ChangeLog,
  CompetitorRecord,
  PipelineStage,
  StrategicBrief,
} from '../types.ts';
import { formatShortDate } from '../utils/format.ts';
import { PipelineStepper } from './PipelineStepper.tsx';
import { SeverityBadge } from './SeverityBadge.tsx';

interface OverviewViewProps {
  competitors: CompetitorRecord[];
  changes: ChangeLog[];
  strategicBrief: StrategicBrief | null;
  pipelineStage: PipelineStage;
  pipelineMessage: string;
  pipelineErrorCode: string | null;
  isBusy: boolean;
  onScanUrl: (payload: {
    url: string;
    rawText?: string;
    competitorId?: string;
    competitorName?: string;
    autoDiscover?: boolean;
    replaceWorkspace?: boolean;
  }) => Promise<void>;
  onDiscoverCompetitors: (competitorId?: string) => Promise<void>;
  onSimulateChange: (competitorId?: string) => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onNavigate: (tab: 'overview' | 'matrix' | 'feed' | 'strategy') => void;
  onInspectCompetitor: (competitor: CompetitorRecord) => void;
}

export function OverviewView({
  competitors,
  changes,
  strategicBrief,
  pipelineStage,
  pipelineMessage,
  pipelineErrorCode,
  isBusy,
  onScanUrl,
  onDiscoverCompetitors,
  onSimulateChange,
  onLoadDemo,
  onNavigate,
  onInspectCompetitor,
}: OverviewViewProps) {
  const [urlInput, setUrlInput] = useState('');
  const [rawTextMode, setRawTextMode] = useState(false);
  const [rawTextInput, setRawTextInput] = useState('');
  const [nameHint, setNameHint] = useState('');
  const [targetCompetitorId, setTargetCompetitorId] = useState('');
  const [autoDiscover, setAutoDiscover] = useState(true);
  const [dismissedBannerMsg, setDismissedBannerMsg] = useState<string | null>(null);

  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recentChangesCount = changes.filter(
    (c) => new Date(c.timestamp).getTime() >= thirtyDaysAgo
  ).length;
  const highSeverityCount = changes.filter((c) => c.severity === 'HIGH').length;
  const opportunitiesCount = strategicBrief
    ? strategicBrief.positioningAndPricingGaps.length +
      strategicBrief.recommendedCounterMoves.length
    : 0;

  const hasBaseline = competitors.some((c) => c.isBaseline);
  const trackedCompetitorCount = hasBaseline
    ? competitors.filter((c) => !c.isBaseline).length
    : competitors.length;

  const isFetchIssueError =
    pipelineStage === 'error' &&
    pipelineMessage !== dismissedBannerMsg &&
    (pipelineErrorCode === 'BOT_BLOCKED' ||
      pipelineErrorCode === 'EMPTY_CONTENT' ||
      pipelineErrorCode === 'FETCH_FAILED');

  const isBotBlocked =
    pipelineErrorCode === 'BOT_BLOCKED' || pipelineErrorCode === 'EMPTY_CONTENT';

  const willScanPastedText =
    rawTextInput.trim().length > 0 || (rawTextMode && urlInput.trim().length === 0);

  // Top 4 recent high-priority changes (HIGH first, then newest)
  const priorityChanges = useMemo(() => {
    const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;
    return [...changes]
      .sort((a, b) => {
        const sevDiff = rank[a.severity] - rank[b.severity];
        if (sevDiff !== 0) return sevDiff;
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      })
      .slice(0, 4);
  }, [changes]);

  // Top 3 strategic opportunities preview
  const topOpportunities = useMemo(() => {
    if (!strategicBrief) return [];
    const combined = [
      ...strategicBrief.positioningAndPricingGaps,
      ...strategicBrief.recommendedCounterMoves,
    ];
    return combined.slice(0, 3);
  }, [strategicBrief]);

  const normalizeSubmittedUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^[a-z][a-z\d+\-.]*:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed.replace(/^\/+/, '')}`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setDismissedBannerMsg(null);
    const isAddMode = targetCompetitorId === '__add__';
    const isRescanMode = Boolean(targetCompetitorId && targetCompetitorId !== '__add__');
    const normalizedUrl = normalizeSubmittedUrl(urlInput);
    await onScanUrl({
      url: normalizedUrl,
      rawText: willScanPastedText ? rawTextInput.trim() : undefined,
      competitorId: isRescanMode ? targetCompetitorId : undefined,
      competitorName: nameHint.trim() || undefined,
      autoDiscover: isRescanMode ? false : autoDiscover,
      replaceWorkspace: !isAddMode && !isRescanMode,
    });
    if (!isAddMode && !isRescanMode) {
      setTargetCompetitorId('');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Minimal KPI Row */}
      <section
        aria-label="Key Intelligence Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6"
      >
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6">
          <div className="text-xs font-medium tracking-wider uppercase text-slate-500 dark:text-zinc-400">
            Tracked Competitors
          </div>
          <div className="mt-2 text-3xl font-display font-semibold tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
            {trackedCompetitorCount}
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6">
          <div className="text-xs font-medium tracking-wider uppercase text-slate-500 dark:text-zinc-400">
            Changes (30 Days)
          </div>
          <div className="mt-2 text-3xl font-display font-semibold tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
            {recentChangesCount}
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6">
          <div className="text-xs font-medium tracking-wider uppercase text-slate-500 dark:text-zinc-400">
            High-Severity Alerts
          </div>
          <div
            className={`mt-2 text-3xl font-display font-semibold tracking-tight tabular-nums ${
              highSeverityCount > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-zinc-50'
            }`}
          >
            {highSeverityCount}
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6">
          <div className="text-xs font-medium tracking-wider uppercase text-slate-500 dark:text-zinc-400">
            Open Opportunities
          </div>
          <div className="mt-2 text-3xl font-display font-semibold tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
            {opportunitiesCount}
          </div>
        </div>
      </section>

      {/* 2. Cohesive Command Bar (Scan URL + Demo / Simulate Ghost Actions) */}
      <section className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex flex-col xl:flex-row xl:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Globe className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                inputMode="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="competitor.com/pricing or https://..."
                required={!willScanPastedText}
                disabled={isBusy}
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900"
              />
            </div>

            {competitors.length > 0 && (
              <select
                aria-label="Scan scope"
                value={targetCompetitorId}
                onChange={(e) => setTargetCompetitorId(e.target.value)}
                disabled={isBusy}
                className="px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 xl:w-52"
              >
                <option value="">New search (replaces list)</option>
                <option value="__add__">Add to current list</option>
                {competitors.map((c) => (
                  <option key={c.id} value={c.id}>
                    Re-scan: {c.name}
                  </option>
                ))}
              </select>
            )}

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {willScanPastedText ? 'Scan Pasted Text' : 'Scan URL'}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={onLoadDemo}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5" />
                Load Demo Data
              </button>

              <button
                type="button"
                disabled={isBusy || competitors.length === 0}
                onClick={() => onSimulateChange(competitors[0]?.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                title={
                  competitors.length === 0
                    ? 'Load demo data or scan a URL first'
                    : `Simulate a pricing or feature update on ${competitors[0]?.name}`
                }
              >
                <Play className="w-3.5 h-3.5" />
                Simulate Change
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
            {(!targetCompetitorId || targetCompetitorId === '__add__') ? (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoDiscover}
                  onChange={(e) => setAutoDiscover(e.target.checked)}
                  disabled={isBusy}
                  className="rounded border-slate-300 dark:border-zinc-700 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Auto-discover 3 direct competitors when scanning</span>
              </label>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={() => setRawTextMode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition-colors shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              {rawTextMode ? 'Hide raw text input' : 'Paste raw page text'}
              {rawTextMode ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {isFetchIssueError && (
            <div className="p-3.5 rounded-lg border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {isBotBlocked
                      ? 'Automated fetch blocked by bot protection or login gate'
                      : 'Unable to reach target URL'}
                  </p>
                  <p className="mt-0.5 text-amber-800 dark:text-amber-300/90">
                    {pipelineMessage}
                  </p>
                  {!rawTextMode && (
                    <button
                      type="button"
                      onClick={() => setRawTextMode(true)}
                      className="mt-1.5 font-semibold underline"
                    >
                      Paste raw text manually
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDismissedBannerMsg(pipelineMessage)}
                className="text-[11px] font-medium hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {rawTextMode && (
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={nameHint}
                  onChange={(e) => setNameHint(e.target.value)}
                  placeholder="Optional company name (e.g. Notion)"
                  disabled={isBusy}
                  className="px-3.5 py-2 text-xs rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="md:col-span-2 text-xs text-slate-500 dark:text-zinc-400 flex items-center">
                  Copy visible pricing tiers and feature bullets directly from any page to run extraction.
                </div>
              </div>
              <textarea
                rows={4}
                value={rawTextInput}
                onChange={(e) => setRawTextInput(e.target.value)}
                placeholder="Paste pricing or product page text here..."
                disabled={isBusy}
                className="w-full p-3 text-xs font-mono rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}
        </form>

        <PipelineStepper stage={pipelineStage} message={pipelineMessage} />
      </section>

      {/* 3. Empty State or Clean 2-Column Executive Summary */}
      {competitors.length === 0 ? (
        <section className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-10 text-center">
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-zinc-100">
            No companies tracked yet
          </h2>
          <p className="mt-1.5 max-w-md mx-auto text-sm text-slate-600 dark:text-zinc-400">
            Enter a public pricing URL above to run the 5-stage pipeline, or load the demo dataset to explore live diffs and strategy plays.
          </p>
          <button
            type="button"
            disabled={isBusy}
            onClick={onLoadDemo}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4" />
            Load Demo Data
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Recent High-Priority Changes (Top 4 Diffs) */}
          <section className="min-w-0 bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-zinc-800">
                <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-zinc-50">
                  Recent High-Priority Changes
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('feed')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
                >
                  Full feed
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {priorityChanges.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Baseline captured. Re-scan a company or click Simulate Change to log pricing and feature diffs.
                  </p>
                  {competitors.length === 1 && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDiscoverCompetitors(competitors[0].id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Compass className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      Find 3 Competitors for {competitors[0].name}
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-200/80 dark:divide-zinc-800">
                  {priorityChanges.map((chg) => (
                    <div key={chg.id} className="py-4 space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <SeverityBadge severity={chg.severity} />
                          <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                            {chg.competitorName}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 tabular-nums shrink-0">
                          {formatShortDate(chg.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-800 dark:text-zinc-200 truncate">
                        {chg.title}
                      </p>
                      <div className="text-[11px] font-mono flex flex-wrap items-center gap-1.5">
                        <span className="text-red-600 dark:text-red-400 line-through">
                          {chg.beforeValue}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          →
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          {chg.afterValue}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Subtle tracked companies footer strip */}
            <div className="pt-3 border-t border-slate-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-slate-500 dark:text-zinc-400">
                <span>Tracked:</span>
                {competitors.map((comp, idx) => (
                  <span key={comp.id} className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectCompetitor(comp)}
                      className="font-medium text-slate-700 dark:text-zinc-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                    >
                      {comp.name}
                    </button>
                    {idx < competitors.length - 1 && <span aria-hidden="true">·</span>}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('matrix')}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
              >
                Open Matrix
              </button>
            </div>
          </section>

          {/* Right: Top 3 Strategic Opportunities Preview */}
          <section className="min-w-0 bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-zinc-800">
                <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-zinc-50">
                  Top 3 Strategic Opportunities
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('strategy')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
                >
                  Open playbook
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {topOpportunities.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Generate an AI Strategy Brief to surface pricing gaps and recommended counter-moves.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('strategy')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Open Strategy Engine
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-200/80 dark:divide-zinc-800">
                  {topOpportunities.map((item) => {
                    const legacy = item as typeof item & {
                      actionableDetail?: string;
                      priority?: string;
                    };
                    const impact = item.impact_score || legacy.priority || 'High Impact';
                    const actionLine = item.action || legacy.actionableDetail || '';
                    const tag = item.evidence_tag || '';

                    return (
                      <div key={item.id} className="py-4 space-y-1.5 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                            {item.title}
                          </h3>
                          <span className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300 shrink-0">
                            {impact}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-zinc-400 line-clamp-2">
                          {actionLine}
                        </p>
                        {tag && (
                          <div className="pt-0.5">
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                              <ArrowUpRight className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                              {tag}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {strategicBrief && (
              <div className="pt-3 border-t border-slate-200/80 dark:border-zinc-800 text-xs text-slate-600 dark:text-zinc-400 line-clamp-2">
                <span className="font-semibold text-slate-900 dark:text-zinc-100">
                  Verdict:{' '}
                </span>
                {strategicBrief.executiveVerdict ||
                  (strategicBrief as StrategicBrief & { executiveSummary?: string })
                    .executiveSummary}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
