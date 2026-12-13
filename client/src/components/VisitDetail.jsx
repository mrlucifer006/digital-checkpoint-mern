import { useState } from 'react';
import StatusBadge from './StatusBadge.jsx';
import ErrorAlert from './ErrorAlert.jsx';

// Which buttons to show for each status. Mirrors the server's TRANSITIONS table;
// the server is still the authority and returns 409 if the status changed meanwhile.
const ACTIONS_BY_STATUS = {
  pending: [
    { action: 'approve', label: 'Approve entry', className: 'btn btn-primary' },
    { action: 'reject', label: 'Reject', className: 'btn btn-danger' },
  ],
  inside: [{ action: 'exit', label: 'Record exit', className: 'btn btn-primary' }],
  exited: [],
  rejected: [],
};

export default function VisitDetail({ visit, onAction, busyAction, actionError, onClose }) {
  const [note, setNote] = useState('');
  const actions = ACTIONS_BY_STATUS[visit.status] || [];

  async function handleClick(action) {
    const ok = await onAction(visit, action, note.trim());
    if (ok) setNote('');
  }

  return (
    <div className="card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xl font-bold tracking-wider">{visit.passCode}</p>
          <p className="text-sm text-slate-500">{visit.route?.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={visit.status} />
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600"
              aria-label="Close"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-slate-500">Group leader</dt>
          <dd className="font-medium">{visit.leaderName}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Group size</dt>
          <dd className="font-medium">{visit.groupSize}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Phone</dt>
          <dd className="font-medium">{visit.phone}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Vehicle</dt>
          <dd className="font-medium">{visit.vehicleNumber || '—'}</dd>
        </div>
      </dl>

      {actions.length > 0 ? (
        <div className="mt-5 space-y-3">
          <input
            className="input"
            placeholder="Optional note (max 200 characters)"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            {actions.map(({ action, label, className }) => (
              <button
                key={action}
                type="button"
                className={className}
                disabled={Boolean(busyAction)}
                onClick={() => handleClick(action)}
              >
                {busyAction === action ? 'Saving…' : label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-5 text-sm text-slate-500">
          No further actions: this visit is {visit.status}.
        </p>
      )}

      {actionError && (
        <div className="mt-3">
          <ErrorAlert error={actionError} />
        </div>
      )}

      <h3 className="mt-6 text-sm font-semibold text-slate-700">History</h3>
      <ol className="mt-2 space-y-2 border-l-2 border-slate-200 pl-4 text-sm">
        {visit.history.map((h, i) => (
          <li key={i}>
            <p>
              <span className="font-medium capitalize">{h.action}</span>{' '}
              <span className="text-slate-500">
                {h.fromStatus ? `${h.fromStatus} → ` : ''}
                {h.toStatus} by {h.actor}
              </span>
            </p>
            <p className="text-xs text-slate-400">{new Date(h.timestamp).toLocaleString()}</p>
            {h.note && <p className="text-slate-600">“{h.note}”</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}
