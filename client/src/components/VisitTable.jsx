import StatusBadge from './StatusBadge.jsx';

export default function VisitTable({ visits, selectedId, onSelect }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-left text-slate-500">
          <tr>
            <th className="px-4 py-2 font-medium">Pass code</th>
            <th className="px-4 py-2 font-medium">Leader</th>
            <th className="px-4 py-2 font-medium">Group</th>
            <th className="px-4 py-2 font-medium">Route</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium">Registered</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {visits.map((v) => (
            <tr
              key={v.id}
              onClick={() => onSelect(v)}
              className={`cursor-pointer hover:bg-slate-50 ${selectedId === v.id ? 'bg-emerald-50' : ''}`}
            >
              <td className="px-4 py-2 font-mono whitespace-nowrap">{v.passCode}</td>
              <td className="px-4 py-2">{v.leaderName}</td>
              <td className="px-4 py-2 tabular-nums">{v.groupSize}</td>
              <td className="px-4 py-2">{v.route?.name ?? '—'}</td>
              <td className="px-4 py-2">
                <StatusBadge status={v.status} />
              </td>
              <td className="px-4 py-2 text-slate-500">{new Date(v.createdAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
