import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Database,
  ExternalLink,
  FileText,
  Globe,
  Play,
  Sparkles,
} from 'lucide-react';
import type {
  ChangeLog,
  CompetitorRecord,
  PipelineStage,
  StrategicBrief,
} from '../types.ts';
import { deriveMatrixPrices, formatShortDate, isSafeHttpUrl } from '../utils/format.ts';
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
  const [simCompetitorId, setSimCompetitorId] = useState('');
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

  const isFetchIssueError =
    pipelineStage === 'error' &&
    pipelineMessage !== dismissedBannerMsg &&
    (pipelineErrorCode === 'BOT_BLOCKED' ||
      pipelineErrorCode === 'EMPTY_CONTENT' ||
      pipelineErrorCode === 'FETCH_FAILED');

  const isBotBlocked =
    pipelineErrorCode === 'BOT_BLOCKED' || pipelineErrorCode === 'EMPTY_CONTENT';

  const hasBaseline = competitors.some((c) => c.isBaseline);
  const trackedCompetitorCount = hasBaseline
    ? competitors.filter((c) => !c.isBaseline).length
    : competitors.length;

  const willScanPastedText =
    rawTextInput.trim().length > 0 || (rawTextMode && urlInput.trim().length === 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setDismissedBannerMsg(null);
    const isAddMode = targetCompetitorId === '__add__';
    const isRescanMode = Boolean(targetCompetitorId && targetCompetitorId !== '__add__');
    await onScanUrl({
      url: urlInput.trim(),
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

  const activeSimId = simCompetitorId || competitors[0]?.id;

  return (
    <div className="space-y-6">
      {/* KPI Header Strip */}
      <section aria-label="Key Intelligence Metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Tracked Competitors
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-display font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
              {trackedCompetitorCount}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('matrix')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              View Matrix
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Detected Changes (Last 30 Days)
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-display font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
              {recentChangesCount}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('feed')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              View Timeline
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            High-Severity Alerts
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span
              className={`text-3xl font-display font-semibold tracking-tight tabular-nums ${
                highSeverityCount > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              {highSeverityCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Pricing &amp; tier gates
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Open Market Opportunities
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-display font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
              {opportunitiesCount}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('strategy')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Open Brief
            </button>
          </div>
        </div>
      </section>

      {/* Primary Workspace: Scan New Competitor URL + Simulate Market Change */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-slate-50">
              Source Monitoring &amp; Extraction Pipeline
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Scan any public pricing or features page, or paste raw page copy to run structured Gemini extraction and diff detection.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isBusy}
              onClick={onLoadDemo}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5" />
              Load Realistic Demo Dataset
            </button>
            <div className="flex items-center gap-1.5">
              {competitors.length > 1 && (
                <select
                  aria-label="Competitor to simulate"
                  value={activeSimId ?? ''}
                  onChange={(e) => setSimCompetitorId(e.target.value)}
                  disabled={isBusy}
                  className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {competitors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={isBusy || competitors.length === 0}
                onClick={() => onSimulateChange(activeSimId)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                title={
                  competitors.length === 0
                    ? 'Scan a competitor or load the demo dataset first'
                    : 'Mutate pricing & features and run live Gemini diff detection'
                }
              >
                <Play className="w-3.5 h-3.5" />
                Simulate Market Change
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://competitor.com/pricing"
                required={!willScanPastedText}
                disabled={isBusy}
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-900"
              />
            </div>

            {competitors.length > 0 && (
              <select
                aria-label="Scan mode"
                value={targetCompetitorId}
                onChange={(e) => setTargetCompetitorId(e.target.value)}
                disabled={isBusy}
                className="px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 md:w-64"
              >
                <option value="">New website search (wipes old)</option>
                <option value="__add__">Add to current list</option>
                {competitors.map((c) => (
                  <option key={c.id} value={c.id}>
                    Re-scan: {c.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              {willScanPastedText ? 'Scan Pasted Text' : 'Scan New Competitor URL'}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            {(!targetCompetitorId || targetCompetitorId === '__add__') && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoDiscover}
                  onChange={(e) => setAutoDiscover(e.target.checked)}
                  disabled={isBusy}
                  className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
                />
                <span>
                  Auto-discover 3 direct competitors via Google Search (recommended when entering your own company URL)
                </span>
              </label>
            )}

            <button
              type="button"
              onClick={() => setRawTextMode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              {rawTextMode
                ? 'Hide raw page text fallback'
                : 'Site blocking bots? Paste raw page text instead'}
              {rawTextMode ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {isFetchIssueError && (
            <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {isBotBlocked
                      ? 'Automated HTML fetch blocked by bot protection or login gate'
                      : 'Unable to fetch target URL directly'}
                  </p>
                  <p className="mt-0.5 text-amber-800 dark:text-amber-300/90">
                    {pipelineMessage} Open the competitor’s pricing page in your browser, copy the visible text (Ctrl+A / Cmd+A), and paste it below to run the exact same Gemini extraction &amp; diff pipeline.
                  </p>
                  {!rawTextMode && (
                    <button
                      type="button"
                      onClick={() => setRawTextMode(true)}
                      className="mt-2 font-semibold text-amber-900 dark:text-amber-100 underline"
                    >
                      Open raw text paste input
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDismissedBannerMsg(pipelineMessage)}
                className="text-[11px] font-medium text-amber-800 dark:text-amber-300 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {rawTextMode && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={nameHint}
                  onChange={(e) => setNameHint(e.target.value)}
                  placeholder="Optional competitor name (e.g. Notion)"
                  disabled={isBusy}
                  className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="md:col-span-2 text-xs text-slate-500 dark:text-slate-400 flex items-center">
                  Paste pricing tiers, monthly/annual figures, seat limits, and feature bullets directly from any page.
                </div>
              </div>
              <textarea
                rows={5}
                value={rawTextInput}
                onChange={(e) => setRawTextInput(e.target.value)}
                placeholder="Paste raw pricing or product page text here..."
                disabled={isBusy}
                className="w-full p-3.5 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}
        </form>

        <PipelineStepper stage={pipelineStage} message={pipelineMessage} />
      </section>

      {/* Empty State or Populated Intelligence Overview */}
      {competitors.length === 0 ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            No competitors tracked yet
          </h3>
          <p className="mt-2 max-w-lg mx-auto text-sm text-slate-600 dark:text-slate-400">
            Enter a live public competitor pricing URL above to run the 5-stage Gemini extraction pipeline, or load the pre-built dataset for Linear, ClickUp, and Asana to explore historical change detection immediately.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={onLoadDemo}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="w-4 h-4" />
              Load Realistic Demo Dataset
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Tracked Competitors Summary */}
          <section className="lg:col-span-7 min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-50 truncate">
                Tracked Companies &amp; Competitors
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('matrix')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Compare side-by-side
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {competitors.length === 1 && (
              <div className="mt-4 p-3.5 rounded-lg border border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-xs text-blue-900 dark:text-blue-200">
                  <span className="font-semibold">Only {competitors[0].name} is tracked right now.</span>{' '}
                  Click <span className="font-semibold">Find Competitors</span> to search Google and pull in direct market competitors automatically.
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onDiscoverCompetitors(competitors[0].id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Find Competitors
                </button>
              </div>
            )}

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {competitors.map((comp) => {
                const prices = deriveMatrixPrices(comp.latestProfile.pricing_tiers);
                const compChanges = changes.filter((ch) => ch.competitorId === comp.id);
                const displayName = comp.name?.trim() || comp.domain || 'Competitor';
                return (
                  <div
                    key={comp.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => onInspectCompetitor(comp)}
                          className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 truncate text-left"
                        >
                          {displayName}
                        </button>
                        {isSafeHttpUrl(comp.sourceUrl) && (
                          <a
                            href={comp.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
                            title={comp.sourceUrl}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 break-words">
                        {comp.latestProfile.tagline_and_positioning}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {comp.isBaseline && (
                          <>
                            <span className="font-sans font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
                              Baseline Company
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="whitespace-nowrap">{comp.snapshots.length} snapshots</span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">{compChanges.length} logged changes</span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">Updated {formatShortDate(comp.updatedAt)}</span>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 sm:w-56 sm:max-w-[228px] min-w-0 shrink-0">
                      <div className="min-w-0 max-w-full sm:text-right">
                        <div
                          className="text-xs text-slate-500 dark:text-slate-400 truncate"
                          title={prices.proTierName}
                        >
                          {prices.proTierName} tier
                        </div>
                        <div
                          className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate"
                          title={prices.proTierPrice}
                        >
                          {prices.proTierPrice}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDiscoverCompetitors(comp.id)}
                          className="px-2.5 py-1 text-xs font-medium rounded border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 disabled:opacity-50 whitespace-nowrap shrink-0"
                          title={`Discover direct competitors for ${displayName}`}
                        >
                          Find Competitors
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectCompetitor(comp)}
                          className="px-2.5 py-1 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          Inspect JSON
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right: Latest Market Signals */}
          <section className="lg:col-span-5 min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-50 truncate">
                Latest Change Signals
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('feed')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Full feed
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {changes.length === 0 ? (
              <p className="py-8 text-sm text-slate-500 dark:text-slate-400 text-center">
                No diffs recorded yet. Re-scan an existing competitor or click “Simulate Market Change” to trigger the diff engine.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {changes.slice(0, 4).map((chg) => (
                  <div key={chg.id} className="py-3.5 space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <SeverityBadge severity={chg.severity} />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {chg.competitorName}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {formatShortDate(chg.timestamp)}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-800 dark:text-slate-200 break-words">
                      {chg.title}
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-1.5 break-words">
                      <span className="text-red-700 dark:text-red-400 line-through break-words">
                        {chg.beforeValue}
                      </span>
                      <span aria-hidden="true">→</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium break-words">
                        {chg.afterValue}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
