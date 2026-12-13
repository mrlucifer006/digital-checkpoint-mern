import { STATUS_LABELS } from '../constants/status.js';

const TILES = [
  { key: '', label: 'All' },
  ...Object.entries(STATUS_LABELS).map(([key, label]) => ({ key, label })),
];

// Count tiles that double as the list filter.
export default function StatusCounts({ counts, active, onSelect }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {TILES.map(({ key, label }) => {
        const value = key ? counts?.[key] : counts?.total;
        const isActive = active === key;
        return (
          <button
            key={label}
            type="button"
            onClick={() => onSelect(key)}
            aria-pressed={isActive}
            className={`rounded-xl border p-4 text-left transition ${
              isActive
                ? 'border-emerald-700 bg-emerald-50 ring-2 ring-emerald-700/20'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <p className="text-sm text-slate-500">{label}</p>
            <p className="text-2xl font-bold tabular-nums">{value ?? '—'}</p>
          </button>
        );
      })}
    </div>
  );
}
