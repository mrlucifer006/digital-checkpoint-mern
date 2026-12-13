import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import StatusBadge from './StatusBadge.jsx';

// Visitor-facing pass. The QR encodes exactly the same string as the typed code.
export default function PassCard({ pass }) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(pass.passCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard may be unavailable; the code is visible anyway */
    }
  }

  return (
    <div className="card mx-auto max-w-md text-center">
      <p className="text-sm font-medium uppercase tracking-wide text-slate-500">Checkpoint pass</p>

      <p className="mt-3 font-mono text-3xl font-bold tracking-widest text-emerald-900">
        {pass.passCode}
      </p>
      <button type="button" onClick={copyCode} className="btn btn-secondary mt-3">
        {copied ? 'Copied!' : 'Copy code'}
      </button>

      <div className="mt-5 flex justify-center">
        <QRCodeSVG
          value={pass.passCode}
          size={168}
          marginSize={2}
          role="img"
          aria-label="Pass code QR"
        />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-left text-sm">
        <div>
          <dt className="text-slate-500">Group leader</dt>
          <dd className="font-medium">{pass.leaderName}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Group size</dt>
          <dd className="font-medium">{pass.groupSize}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Route</dt>
          <dd className="font-medium">{pass.route?.name ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Status</dt>
          <dd>
            <StatusBadge status={pass.status} />
          </dd>
        </div>
      </dl>

      <p className="mt-4 text-xs text-slate-500">
        Registered {new Date(pass.registeredAt).toLocaleString()}. Show this code to the checkpoint
        officer.
      </p>
    </div>
  );
}
