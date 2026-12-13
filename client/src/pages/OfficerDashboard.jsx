import { useCallback, useEffect, useRef, useState } from 'react';
import { listVisits, lookupPass, transitionVisit } from '../api/endpoints.js';
import LookupBar from '../components/LookupBar.jsx';
import StatusCounts from '../components/StatusCounts.jsx';
import VisitTable from '../components/VisitTable.jsx';
import VisitDetail from '../components/VisitDetail.jsx';
import Loader from '../components/Loader.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';
import EmptyState from '../components/EmptyState.jsx';

const REFRESH_MS = 10000; // "live" counts: poll every 10 seconds

export default function OfficerDashboard() {
  // List + counts
  const [filter, setFilter] = useState('');
  const [data, setData] = useState(null); // { visits, counts }
  const [listError, setListError] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  // Lookup + selected visit
  const [selected, setSelected] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState(null);

  // Status change
  const [busyAction, setBusyAction] = useState(null);
  const [actionError, setActionError] = useState(null);

  // Every list request takes a new id; only the newest one may write state. A slow
  // response for an old filter (or an older poll) is dropped instead of overwriting
  // the list the officer is looking at.
  const latestRequestId = useRef(0);
  const selectionVersion = useRef(0);

  // State is only set in the callbacks, after the request finishes.
  const refresh = useCallback(() => {
    const requestId = ++latestRequestId.current;
    return listVisits(filter).then(
      (result) => {
        if (requestId !== latestRequestId.current) return;
        setData(result);
        setListError(null);
      },
      (err) => {
        if (requestId !== latestRequestId.current) return;
        setListError(err);
      }
    );
  }, [filter]);

  // Load now, then poll. Re-runs when the filter changes.
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => {
      clearInterval(timer);
      latestRequestId.current += 1;
    };
  }, [refresh, refreshVersion]);

  function changeFilter(next) {
    if (next === filter) return;
    latestRequestId.current += 1;
    setListError(null);
    setData(null); // show the loader for the new filter
    setFilter(next);
  }

  function selectVisit(visit) {
    selectionVersion.current += 1;
    setLookupLoading(false);
    setSelected(visit);
    setLookupError(null);
    setActionError(null);
  }

  async function handleLookup(passCode) {
    const version = ++selectionVersion.current;
    setLookupLoading(true);
    setLookupError(null);
    setActionError(null);
    try {
      const { visit } = await lookupPass(passCode);
      if (version !== selectionVersion.current) return;
      setSelected(visit);
    } catch (err) {
      if (version !== selectionVersion.current) return;
      setSelected(null);
      setLookupError(err);
    } finally {
      if (version === selectionVersion.current) setLookupLoading(false);
    }
  }

  // Returns true on success so the detail panel can clear its note field.
  async function handleAction(visit, action, note) {
    const version = ++selectionVersion.current;
    setLookupLoading(false);
    setBusyAction(action);
    setActionError(null);
    try {
      const { visit: updated } = await transitionVisit(visit.id, action, note);
      if (version === selectionVersion.current) setSelected(updated);
      return true;
    } catch (err) {
      if (version !== selectionVersion.current) return false;
      setActionError(err);
      // 409: someone else changed it first. Reload so the officer sees the real status.
      if (err.status === 409) {
        try {
          const { visit: fresh } = await lookupPass(visit.passCode);
          if (version === selectionVersion.current) setSelected(fresh);
        } catch {
          /* keep showing the conflict message */
        }
      }
      return false;
    } finally {
      setBusyAction(null);
      setRefreshVersion((current) => current + 1);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Checkpoint dashboard</h1>
          <p className="text-sm text-slate-500">
            Counts refresh every {REFRESH_MS / 1000} seconds.
          </p>
        </div>
      </div>

      <StatusCounts counts={data?.counts} active={filter} onSelect={changeFilter} />

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="space-y-3 lg:col-span-2">
          <h2 className="font-semibold">Look up a pass</h2>
          <LookupBar onLookup={handleLookup} loading={lookupLoading} />
          <ErrorAlert error={lookupError} />
          {selected ? (
            <VisitDetail
              key={selected.id}
              visit={selected}
              onAction={handleAction}
              busyAction={busyAction}
              actionError={actionError}
              onClose={() => selectVisit(null)}
            />
          ) : (
            !lookupError && (
              <EmptyState title="No visit selected">
                Enter a pass code or click a row in the list.
              </EmptyState>
            )
          )}
        </section>

        <section className="space-y-3 lg:col-span-3">
          <h2 className="font-semibold">Recent visits{filter && ` · ${filter}`}</h2>
          {listError && <ErrorAlert error={listError} onRetry={refresh} />}
          {!data && !listError && <Loader label="Loading visits…" />}
          {data && data.visits.length === 0 && (
            <EmptyState title={filter ? `No ${filter} visits` : 'No visits yet'}>
              New registrations will appear here automatically.
            </EmptyState>
          )}
          {data && data.visits.length > 0 && (
            <VisitTable visits={data.visits} selectedId={selected?.id} onSelect={selectVisit} />
          )}
        </section>
      </div>
    </div>
  );
}
