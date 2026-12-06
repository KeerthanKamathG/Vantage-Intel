import { useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { CompetitorRecord } from '../types.ts';
import { formatDateTime, isSafeHttpUrl } from '../utils/format.ts';

interface CompetitorDetailModalProps {
  competitor: CompetitorRecord | null;
  onClose: () => void;
}

export function CompetitorDetailModal({
  competitor,
  onClose,
}: CompetitorDetailModalProps) {
  const [selectedSnapshotIndex, setSelectedSnapshotIndex] = useState<number | null>(null);

  if (!competitor) return null;

  const snapshots = competitor.snapshots;
  const activeIdx =
    selectedSnapshotIndex !== null && snapshots[selectedSnapshotIndex]
      ? selectedSnapshotIndex
      : snapshots.length - 1;
  const activeSnapshot = snapshots[activeIdx];
  const profile = activeSnapshot?.profile ?? competitor.latestProfile;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${competitor.name} extracted intelligence profile`}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-slate-50 truncate">
                {competitor.name}
              </h2>
              {isSafeHttpUrl(competitor.sourceUrl) && (
                <a
                  href={competitor.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  {competitor.domain}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Structured Extraction Profile · {snapshots.length} historical snapshot{snapshots.length === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Snapshot Timeline Tabs */}
        {snapshots.length > 0 && (
          <div className="px-6 py-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              Snapshot:
            </span>
            {snapshots.map((snap, idx) => (
              <button
                key={snap.id}
                type="button"
                onClick={() => setSelectedSnapshotIndex(idx)}
                className={`px-3 py-1.5 text-xs font-mono rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  idx === activeIdx
                    ? 'bg-white dark:bg-slate-800 border-blue-500 text-blue-700 dark:text-blue-300 font-medium'
                    : 'bg-transparent border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {snap.label || `Scan ${idx + 1}`} · {formatDateTime(snap.timestamp)}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Tagline &amp; Positioning
              </div>
              <p className="mt-1.5 text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                {profile.tagline_and_positioning}
              </p>
            </div>
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Target Audience
              </div>
              <p className="mt-1.5 text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                {profile.target_audience}
              </p>
            </div>
          </div>

          {/* Pricing Tiers */}
          <div>
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Extracted Pricing Tiers
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {profile.pricing_tiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="min-w-0 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
                    {tier.tier_name}
                  </div>
                  <div className="mt-2 space-y-0.5 font-mono text-xs tabular-nums break-words">
                    <div className="text-slate-900 dark:text-slate-100 font-semibold">
                      Monthly: {tier.monthly_price}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Annual: {tier.annual_price}
                    </div>
                  </div>
                  <ul className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-400 break-words">
                    {tier.key_features.map((feat, fIdx) => (
                      <li key={fIdx}>• {feat}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Differentiators & Raw JSON */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Core Differentiators
              </h4>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {profile.core_differentiators.map((d, idx) => (
                  <li key={idx}>• {d}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Source Text Excerpt
              </h4>
              <p className="mt-2 text-xs font-mono text-slate-500 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
                {activeSnapshot?.rawTextExcerpt || 'No raw excerpt recorded.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
