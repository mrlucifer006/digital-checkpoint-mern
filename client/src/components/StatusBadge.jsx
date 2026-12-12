const STYLES = {
  pending: 'bg-amber-100 text-amber-800 ring-amber-600/20',
  inside: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  exited: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  rejected: 'bg-rose-100 text-rose-800 ring-rose-600/20',
};

export const STATUS_LABELS = {
  pending: 'Pending',
  inside: 'Inside',
  exited: 'Exited',
  rejected: 'Rejected',
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        STYLES[status] || STYLES.exited
      }`}
    >
      {STATUS_LABELS[status] || status}
    </span>
  );
}
