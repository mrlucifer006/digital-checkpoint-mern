import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getRoutes, registerVisit } from '../api/endpoints.js';
import Loader from '../components/Loader.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';
import EmptyState from '../components/EmptyState.jsx';

export const LAST_PASS_KEY = 'dcp_last_pass';

const EMPTY_FORM = { routeId: '', leaderName: '', phone: '', vehicleNumber: '', groupSize: '1' };

// Client-side checks give instant feedback; the server re-validates everything.
function validateForm(form) {
  const errors = {};
  if (!form.routeId) errors.routeId = 'Please choose a route';
  if (form.leaderName.trim().length < 2) errors.leaderName = 'Enter at least 2 characters';
  if (!/^\+?[0-9][0-9 -]{6,18}$/.test(form.phone.trim()))
    errors.phone = 'Enter a valid phone number';
  const size = Number(form.groupSize);
  if (!Number.isInteger(size) || size < 1 || size > 50)
    errors.groupSize = 'Group size must be 1–50';
  return errors;
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [routes, setRoutes] = useState([]);
  const [routesState, setRoutesState] = useState({ loading: true, error: null });
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Fetches routes; state is only set in the callbacks, after the request finishes.
  const fetchRoutes = useCallback(
    () =>
      getRoutes().then(
        (data) => {
          setRoutes(data.routes);
          setRoutesState({ loading: false, error: null });
        },
        (err) => setRoutesState({ loading: false, error: err })
      ),
    []
  );

  // The Retry button shows the loader again, then refetches.
  function retryRoutes() {
    setRoutesState({ loading: true, error: null });
    fetchRoutes();
  }

  // Initial state is already { loading: true }, so the first load only fetches.
  useEffect(() => {
    fetchRoutes();
  }, [fetchRoutes]);

  function update(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError(null);
    const errors = validateForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      const payload = {
        routeId: form.routeId,
        leaderName: form.leaderName.trim(),
        phone: form.phone.trim(),
        groupSize: Number(form.groupSize),
      };
      if (form.vehicleNumber.trim()) payload.vehicleNumber = form.vehicleNumber.trim();

      const { pass } = await registerVisit(payload);
      sessionStorage.setItem(LAST_PASS_KEY, JSON.stringify(pass)); // survives a page refresh
      navigate('/pass', { state: { pass } });
    } catch (err) {
      setSubmitError(err);
    } finally {
      setSubmitting(false);
    }
  }

  if (routesState.loading) return <Loader label="Loading routes…" />;
  if (routesState.error) return <ErrorAlert error={routesState.error} onRetry={retryRoutes} />;
  if (routes.length === 0) {
    return <EmptyState title="No routes are open right now">Please check back later.</EmptyState>;
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">Register your group</h1>
      <p className="mt-1 text-slate-600">
        Fill in your details to get a checkpoint pass code. Show it to the officer at the
        checkpoint.
      </p>

      <form onSubmit={handleSubmit} noValidate className="card mt-6 space-y-4">
        <div>
          <label htmlFor="routeId" className="label">
            Route
          </label>
          <select id="routeId" className="input" value={form.routeId} onChange={update('routeId')}>
            <option value="">Select a route…</option>
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.code})
              </option>
            ))}
          </select>
          {fieldErrors.routeId && <p className="field-error">{fieldErrors.routeId}</p>}
        </div>

        <div>
          <label htmlFor="leaderName" className="label">
            Group leader name
          </label>
          <input
            id="leaderName"
            className="input"
            value={form.leaderName}
            onChange={update('leaderName')}
            maxLength={80}
          />
          {fieldErrors.leaderName && <p className="field-error">{fieldErrors.leaderName}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="phone" className="label">
              Phone
            </label>
            <input
              id="phone"
              type="tel"
              className="input"
              value={form.phone}
              onChange={update('phone')}
              placeholder="+91 98765 43210"
            />
            {fieldErrors.phone && <p className="field-error">{fieldErrors.phone}</p>}
          </div>
          <div>
            <label htmlFor="groupSize" className="label">
              Group size
            </label>
            <input
              id="groupSize"
              type="number"
              min={1}
              max={50}
              step={1}
              className="input"
              value={form.groupSize}
              onChange={update('groupSize')}
            />
            {fieldErrors.groupSize && <p className="field-error">{fieldErrors.groupSize}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="vehicleNumber" className="label">
            Vehicle number <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="vehicleNumber"
            className="input uppercase"
            value={form.vehicleNumber}
            onChange={update('vehicleNumber')}
            maxLength={20}
          />
        </div>

        <ErrorAlert error={submitError} />

        <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
          {submitting ? 'Registering…' : 'Get my pass'}
        </button>
      </form>
    </div>
  );
}
