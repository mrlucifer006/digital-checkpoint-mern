import { Link, useLocation } from 'react-router-dom';
import PassCard from '../components/PassCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { LAST_PASS_KEY } from './RegisterPage.jsx';

function readSavedPass() {
  try {
    return JSON.parse(sessionStorage.getItem(LAST_PASS_KEY));
  } catch {
    return null;
  }
}

// Shows the pass returned by registration. The API has no public "get pass" endpoint,
// so we use the router state, falling back to sessionStorage after a refresh.
// Note: the status shown is the status at registration time.
export default function PassViewPage() {
  const location = useLocation();
  const pass = location.state?.pass || readSavedPass();

  if (!pass) {
    return (
      <EmptyState title="No pass to show yet">
        <Link to="/" className="font-semibold text-emerald-700 underline">
          Register your group
        </Link>{' '}
        to get a pass code.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold">You're registered!</h1>
        <p className="mt-1 text-slate-600">
          Save this pass and show it to the officer at the checkpoint.
        </p>
      </div>
      <PassCard pass={pass} />
      <p className="text-center">
        <Link to="/" className="text-sm font-semibold text-emerald-700 underline">
          Register another group
        </Link>
      </p>
    </div>
  );
}
