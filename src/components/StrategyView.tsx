import { useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Download,
  Loader2,
  Printer,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react';
import type { CompetitorRecord, StrategicBrief, StrategyInsightItem } from '../types.ts';
import { buildMarkdownReport, formatDateTime } from '../utils/format.ts';
import { SeverityBadge } from './SeverityBadge.tsx';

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

function StrategyColumn({
  title,
  subtitle,
  icon,
  items,
  onJumpToChange,
}: {
  title: string;
  subtitle: string;
  icon: 'gaps' | 'threats' | 'moves';
  items: StrategyInsightItem[];
  onJumpToChange: (changeId?: string) => void;
}) {
  const IconComp =
    icon === 'gaps' ? Target : icon === 'threats' ? ShieldAlert : Compass;

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-slate-900 dark:text-slate-50">
          <IconComp className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <h3 className="text-base font-display font-semibold">{title}</h3>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 flex-1">
        {items.map((item) => (
          <div key={item.id} className="py-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {item.title}
              </h4>
              <SeverityBadge severity={item.priority} />
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {item.summary}
            </p>

            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Action:{' '}
              </span>
              {item.actionableDetail}
            </div>

            {item.citations.length > 0 && (
              <div className="pt-1 space-y-1">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Evidence Citations
                </div>
                <ul className="space-y-1">
                  {item.citations.map((cit, idx) => (
                    <li key={idx} className="text-[11px] text-slate-600 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => onJumpToChange(cit.changeId)}
                        className="text-left hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {cit.competitorName}
                        </span>
                        <span className="mx-1" aria-hidden="true">
                          ·
                        </span>
                        <span>{cit.reference}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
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
  const [downloadNotice, setDownloadNotice] = useState(false);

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
    setTimeout(() => setDownloadNotice(false), 2500);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  if (competitors.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
          Add competitors to unlock the AI Strategy Engine
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Scan at least one competitor URL or load the demo dataset to synthesize positioning gaps and counter-moves.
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
    <div className="space-y-6">
      {/* Generator & Export Toolbar */}
      <section className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-slate-50">
              AI Strategy &amp; Opportunity Engine
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Synthesizes all {competitors.length} tracked competitor profiles and recent market diffs via Gemini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {strategicBrief && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadNotice ? 'Downloaded .md' : 'Export Markdown'}
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Export / Print PDF
                </button>
              </>
            )}

            <button
              type="button"
              disabled={isGenerating}
              onClick={onGenerateBrief}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {isGenerating ? 'Synthesizing Strategic Brief...' : 'Generate Strategic Brief'}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="startup-context-input"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Your Startup Positioning Context (used to tailor gaps &amp; counter-moves)
          </label>
          <input
            id="startup-context-input"
            type="text"
            value={startupContext}
            onChange={(e) => onChangeStartupContext(e.target.value)}
            disabled={isGenerating}
            placeholder="Describe your product, ICP, and pricing stage..."
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {strategyError && (
          <div className="p-3 rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{strategyError}</span>
          </div>
        )}
      </section>

      {!strategicBrief ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            Ready to generate your competitive strategy brief
          </h3>
          <p className="mt-1.5 max-w-lg mx-auto text-sm text-slate-600 dark:text-slate-400">
            Click “Generate Strategic Brief” above to analyze all tracked competitor tiers, feature gates, and price movements with Gemini.
          </p>
        </div>
      ) : (
        <>
          {/* Executive Synthesis */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-50">
                Executive Landscape Synthesis
              </h3>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Generated {formatDateTime(strategicBrief.generatedAt)}
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {strategicBrief.executiveSummary}
            </p>
          </section>

          {/* Three Structured Strategy Pillars */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <StrategyColumn
              title="Positioning & Pricing Gaps"
              subtitle="Underserved segments and packaging white spaces"
              icon="gaps"
              items={strategicBrief.positioningAndPricingGaps}
              onJumpToChange={onJumpToChange}
            />
            <StrategyColumn
              title="Competitive Threats"
              subtitle="Aggressive incumbent moves requiring defense"
              icon="threats"
              items={strategicBrief.competitiveThreats}
              onJumpToChange={onJumpToChange}
            />
            <StrategyColumn
              title="Recommended Startup Counter-Moves"
              subtitle="Concrete product and GTM actions to win share"
              icon="moves"
              items={strategicBrief.recommendedCounterMoves}
              onJumpToChange={onJumpToChange}
            />
          </div>
        </>
      )}
    </div>
  );
}
