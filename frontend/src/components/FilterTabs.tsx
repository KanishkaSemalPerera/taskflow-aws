import type { Filter } from '../types';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'done', label: 'Done' },
];

interface Props {
  value: Filter;
  counts: Record<Filter, number>;
  onChange: (filter: Filter) => void;
}

export function FilterTabs({ value, counts, onChange }: Props) {
  return (
    <div role="group" aria-label="Filter tasks" className="flex gap-1">
      {FILTERS.map((filter) => (
        <button
          key={filter.value}
          type="button"
          aria-pressed={value === filter.value}
          className={`btn ${value === filter.value ? 'btn-primary' : 'btn-quiet'}`}
          onClick={() => onChange(filter.value)}
        >
          {filter.label} ({counts[filter.value]})
        </button>
      ))}
    </div>
  );
}
