import { Check, Loader2, AlertCircle } from 'lucide-react';
import type { PipelineStage } from '../types.ts';

interface PipelineStepperProps {
  stage: PipelineStage;
  message: string;
}

const STEPS: Array<{ key: PipelineStage; label: string }> = [
  { key: 'fetching', label: 'Fetching Source...' },
  { key: 'extracting', label: 'Extracting Pricing & Features...' },
  { key: 'discovering', label: 'Discovering Competitors...' },
  { key: 'diffing', label: 'Running Diff Engine...' },
  { key: 'analyzing', label: 'Updating Strategy...' },
];

const ORDER: Record<PipelineStage, number> = {
  idle: -1,
  fetching: 0,
  extracting: 1,
  discovering: 2,
  diffing: 3,
  analyzing: 4,
  complete: 5,
  error: 0,
};

export function PipelineStepper({ stage, message }: PipelineStepperProps) {
  if (stage === 'idle') return null;

  const currentIdx = ORDER[stage];

  return (
    <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {STEPS.map((step, idx) => {
          const isDone = stage === 'complete' || currentIdx > idx;
          const isActive = stage !== 'complete' && stage !== 'error' && currentIdx === idx;
          const isFailed = stage === 'error' && currentIdx === idx;

          return (
            <div
              key={step.key}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs transition-colors ${
                isDone
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800/60 dark:text-emerald-300'
                  : isActive
                    ? 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-950/40 dark:border-blue-800/70 dark:text-blue-300'
                    : isFailed
                      ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800/70 dark:text-red-300'
                      : 'bg-slate-50 border-slate-200 text-slate-500 dark:bg-slate-900/50 dark:border-slate-800 dark:text-slate-400'
              }`}
            >
              <span className="shrink-0">
                {isDone ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : isActive ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />
                ) : isFailed ? (
                  <AlertCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                ) : (
                  <span className="inline-block w-3.5 h-3.5 text-center font-mono text-[10px]">
                    {idx + 1}
                  </span>
                )}
              </span>
              <span className="font-medium truncate">{step.label}</span>
            </div>
          );
        })}
      </div>
      {message && (
        <p
          className={`mt-2.5 text-xs ${
            stage === 'error'
              ? 'text-red-700 dark:text-red-300'
              : stage === 'complete'
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
