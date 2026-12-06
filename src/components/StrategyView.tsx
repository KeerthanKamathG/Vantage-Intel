import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Download,
  Loader2,
  Printer,
  Radio,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type {
  CompetitorRecord,
  StrategicBrief,
  StrategyImpactScore,
  StrategyInsightItem,
} from '../types.ts';
import { buildMarkdownReport, formatDateTime } from '../utils/format.ts';

interface StrategyViewProps {
  competitors: CompetitorRecord[];
  strategicBrief: StrategicBrief | null;
  startupContext: string;
  onChangeStartupContext: (ctx: string) => void;
  isGenerating: boolean;
  strategyError: string | null;
  onGenerateBrief: () => Promise<void>;
  onJumpToChange: (changeId?: string) => void;
  onNavigateOverview: () => void;
}

type PlayCategoryKey = 'all' | 'gaps' | 'threats' | 'moves';

interface EnrichedPlay {
  item: StrategyInsightItem;
  categoryLabel: 'Market Gap' | 'Threat' | 'Counter-Move';
  categoryKey: Exclude<PlayCategoryKey, 'all'>;
  impactScore: StrategyImpactScore;
  signalText: string;
  actionText: string;
  evidenceTag: string;
  changeId?: string;
}

function normalizePlay(
  item: StrategyInsightItem,
  categoryKey: Exclude<PlayCategoryKey, 'all'>,
  categoryLabel: 'Market Gap' | 'Threat' | 'Counter-Move'
): EnrichedPlay {
  const legacy = item as StrategyInsightItem & {
    summary?: string;
    actionableDetail?: string;
    priority?: string;
    citations?: Array<{ competitorName: string; reference: string; changeId?: string }>;
  };

  const impactScore: StrategyImpactScore =
    item.impact_score ||
    (legacy.priority === 'HIGH'
      ? 'High Impact'
      : legacy.priority === 'LOW'
        ? 'Quick Win'
        : 'Medium Impact');

  const signalText = item.signal || legacy.summary || '';
  const actionText = item.action || legacy.actionableDetail || '';
  const firstCitation = legacy.citations?.[0];
  const evidenceTag =
    item.evidence_tag ||
    (firstCitation ? `${firstCitation.competitorName}: ${firstCitation.reference}` : 'Market baseline');

  return {
    item,
    categoryKey,
    categoryLabel,
    impactScore,
    signalText,
    actionText,
    evidenceTag,
    changeId: item.changeId || firstCitation?.changeId,
  };
}

function ImpactBadge({ score }: { score: StrategyImpactScore }) {
  const styles: Record<StrategyImpactScore, string> = {
    'High Impact':
      'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
    'Quick Win':
      'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
    'Medium Impact':
      'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full border whitespace-nowrap shrink-0 ${styles[score]}`}
    >
      {score}
    </span>
  );
}

export function StrategyView({
  competitors,
  strategicBrief,
  startupContext,
  onChangeStartupContext,
  isGenerating,
  strategyError,
  onGenerateBrief,
  onJumpToChange,
  onNavigateOverview,
}: StrategyViewProps) {
  const [activeTab, setActiveTab] = useState<PlayCategoryKey>('all');
  const [downloadNotice, setDownloadNotice] = useState(false);

  const playsByGroup = useMemo(() => {
    if (!strategicBrief) {
      return {
        gaps: [] as EnrichedPlay[],
        threats: [] as EnrichedPlay[],
        moves: [] as EnrichedPlay[],
        all: [] as EnrichedPlay[],
      };
    }

    const gaps = (strategicBrief.positioningAndPricingGaps ?? [])
      .slice(0, 3)
      .map((it) => normalizePlay(it, 'gaps', 'Market Gap'));
    const threats = (strategicBrief.competitiveThreats ?? [])
      .slice(0, 3)
      .map((it) => normalizePlay(it, 'threats', 'Threat'));
    const moves = (strategicBrief.recommendedCounterMoves ?? [])
      .slice(0, 3)
      .map((it) => normalizePlay(it, 'moves', 'Counter-Move'));

    return {
      gaps,
      threats,
      moves,
      all: [...gaps, ...threats, ...moves],
    };
  }, [strategicBrief]);

  const visiblePlays =
    activeTab === 'all'
      ? playsByGroup.all
      : activeTab === 'gaps'
        ? playsByGroup.gaps
        : activeTab === 'threats'
          ? playsByGroup.threats
          : playsByGroup.moves;

  const verdictText = strategicBrief
    ? strategicBrief.executiveVerdict ||
      (strategicBrief as StrategicBrief & { executiveSummary?: string }).executiveSummary ||
      ''
    : '';

  const handleDownloadMarkdown = () => {
    if (!strategicBrief) return;
    const md = buildMarkdownReport(strategicBrief, competitors);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vantage-intel-strategy-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadNotice(true);
    setTimeout(() => setDownloadNotice(false), 2000);
  };

  if (competitors.length === 0) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-10 text-center">
        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-zinc-50">
          Add competitors to generate your strategic playbook
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400">
          Scan a company URL or load the demo dataset from Overview to synthesize gaps, threats, and counter-moves.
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
      {/* 1. Top Executive Signal Banner */}
      <section className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-zinc-400">
              <span className="font-medium tracking-wider uppercase">
                Executive Verdict
              </span>
              {strategicBrief && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatDateTime(strategicBrief.generatedAt)}
                  </span>
                </>
              )}
            </div>

            {strategicBrief ? (
              <p className="text-lg sm:text-xl font-display font-semibold text-slate-900 dark:text-zinc-50 leading-snug text-balance">
                {verdictText}
              </p>
            ) : (
              <p className="text-base sm:text-lg font-display font-medium text-slate-700 dark:text-zinc-300">
                Synthesize {competitors.length} tracked competitor profiles into a 9-play executive brief.
              </p>
            )}
          </div>

          <div className="no-print flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isGenerating}
              onClick={onGenerateBrief}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : strategicBrief ? (
                <RefreshCw className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {isGenerating
                ? 'Generating...'
                : strategicBrief
                  ? 'Refresh Brief'
                  : 'Generate Brief'}
            </button>

            {strategicBrief && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  className="p-2 rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors shrink-0"
                  title={downloadNotice ? 'Downloaded Markdown' : 'Export Markdown (.md)'}
                  aria-label="Export Markdown"
                >
                  {downloadNotice ? (
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="p-2 rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors shrink-0"
                  title="Print or save PDF"
                  aria-label="Export / Print PDF"
                >
                  <Printer className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Compact Startup Context Input */}
        <div className="no-print pt-4 border-t border-slate-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center gap-3">
          <label
            htmlFor="startup-context-input"
            className="text-xs font-medium text-slate-500 dark:text-zinc-400 whitespace-nowrap shrink-0"
          >
            Startup context
          </label>
          <input
            id="startup-context-input"
            type="text"
            value={startupContext}
            onChange={(e) => onChangeStartupContext(e.target.value)}
            disabled={isGenerating}
            placeholder="Describe your product, ICP, and pricing stage..."
            className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {strategyError && (
          <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{strategyError}</span>
          </div>
        )}
      </section>

      {/* 2. Segmented Playbook Grid */}
      {!strategicBrief ? (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-10 text-center">
          <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-zinc-100">
            No brief generated yet
          </h3>
          <p className="mt-1.5 max-w-md mx-auto text-xs text-slate-600 dark:text-zinc-400">
            Click Generate Brief above to distill competitor tiers and recent diffs into 9 actionable plays.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-slate-100 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800">
              {(
                [
                  { key: 'all', label: `All Plays (${playsByGroup.all.length})` },
                  { key: 'gaps', label: `Market Gaps (${playsByGroup.gaps.length})` },
                  { key: 'threats', label: `Threats (${playsByGroup.threats.length})` },
                  { key: 'moves', label: `Counter-Moves (${playsByGroup.moves.length})` },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'bg-white dark:bg-zinc-800 text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {visiblePlays.map((play) => (
              <article
                key={play.item.id}
                className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  {/* Top row: Category + Impact */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 whitespace-nowrap shrink-0">
                      {play.categoryLabel}
                    </span>
                    <ImpactBadge score={play.impactScore} />
                  </div>

                  {/* Bold Headline */}
                  <h3 className="text-base font-display font-semibold text-slate-900 dark:text-zinc-50 leading-snug">
                    {play.item.title}
                  </h3>

                  {/* Two crisp icon-prefixed micro-lines */}
                  <div className="space-y-2.5 text-xs leading-relaxed">
                    <div className="flex items-start gap-2">
                      <Radio className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0 mt-0.5" />
                      <p className="text-slate-600 dark:text-zinc-400">
                        <span className="font-semibold text-slate-900 dark:text-zinc-100">
                          Signal:{' '}
                        </span>
                        {play.signalText}
                      </p>
                    </div>

                    <div className="flex items-start gap-2">
                      <ArrowUpRight className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                      <p className="text-slate-600 dark:text-zinc-400">
                        <span className="font-semibold text-slate-900 dark:text-zinc-100">
                          Move:{' '}
                        </span>
                        {play.actionText}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bottom subtle pill linking directly to source evidence */}
                <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => onJumpToChange(play.changeId)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-[11px] font-mono text-slate-600 dark:text-zinc-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors max-w-full"
                    title="Jump to source change signal"
                  >
                    <span className="truncate">{play.evidenceTag}</span>
                    <ArrowUpRight className="w-3 h-3 shrink-0" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
