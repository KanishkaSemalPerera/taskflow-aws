import type { Priority } from '../types';

const STYLES: Record<Priority, string> = {
  low: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100',
  medium: 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100',
  high: 'bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100',
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STYLES[priority]}`}>
      {priority}
      <span className="sr-only"> priority</span>
    </span>
  );
}
