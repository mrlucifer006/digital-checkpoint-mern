import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

const navClass = ({ isActive }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium ${
    isActive ? 'bg-emerald-800 text-white' : 'text-emerald-50 hover:bg-emerald-800/60'
  }`;

export default function Layout() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/officer/login');
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-emerald-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="text-lg font-bold tracking-tight text-white">
            Digital Checkpoint
          </Link>
          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              Register
            </NavLink>
            <NavLink to="/pass" className={navClass}>
              My pass
            </NavLink>
            <NavLink to={isAuthenticated ? '/officer' : '/officer/login'} className={navClass}>
              Officer
            </NavLink>
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="ml-2 rounded-md px-3 py-1.5 text-sm text-emerald-100 hover:text-white"
              >
                Log out {user?.username}
              </button>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
