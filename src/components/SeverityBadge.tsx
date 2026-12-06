import type { ChangeSeverity } from '../types.ts';

interface SeverityBadgeProps {
  severity: ChangeSeverity;
  labelPrefix?: string;
}

export function SeverityBadge({ severity, labelPrefix }: SeverityBadgeProps) {
  const styles: Record<ChangeSeverity, string> = {
    HIGH: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70',
    MEDIUM:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    LOW: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold tracking-wide border rounded whitespace-nowrap shrink-0 ${styles[severity]}`}
    >
      {labelPrefix ? `${labelPrefix} · ${severity}` : severity}
    </span>
  );
}
