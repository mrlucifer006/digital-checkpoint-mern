import { useState } from 'react';

// Officer types (or pastes) the visitor's code. Input is uppercased as they type.
export default function LookupBar({ onLookup, loading }) {
  const [code, setCode] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = code.trim();
    if (trimmed) onLookup(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <label htmlFor="passCode" className="sr-only">
        Pass code
      </label>
      <input
        id="passCode"
        className="input font-mono tracking-wider"
        placeholder="DCP-XXXX-XXXX"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        autoComplete="off"
        maxLength={32}
      />
      <button type="submit" className="btn btn-primary shrink-0" disabled={loading || !code.trim()}>
        {loading ? 'Looking up…' : 'Look up'}
      </button>
    </form>
  );
}
