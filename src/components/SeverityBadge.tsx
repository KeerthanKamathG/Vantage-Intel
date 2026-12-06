import type { ChangeSeverity } from '../types.ts';

interface SeverityBadgeProps {
  severity: ChangeSeverity;
  labelPrefix?: string;
}

export function SeverityBadge({ severity, labelPrefix }: SeverityBadgeProps) {
  const styles: Record<ChangeSeverity, string> = {
    HIGH: 'bg-red-50 text-red-700 border-red-200/80 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60',
    MEDIUM:
      'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    LOW: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold tracking-wide border rounded-md whitespace-nowrap shrink-0 ${styles[severity]}`}
    >
      {labelPrefix ? `${labelPrefix} · ${severity}` : severity}
    </span>
  );
}
