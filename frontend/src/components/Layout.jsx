import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { canAccess, useAuth } from '../context/AuthContext.jsx';
import { Spinner, btn } from './ui.jsx';

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-indigo-100 text-indigo-800' : 'text-slate-700 hover:bg-slate-100'}`;

export function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
        <Link to="/" className="mr-4 text-lg font-bold text-indigo-700">Job Finder</Link>
        <NavLink to="/" end className={linkClass}>Jobs</NavLink>
        {user?.role === 'seeker' && (
          <>
            <NavLink to="/saved" className={linkClass}>Saved</NavLink>
            <NavLink to="/applications" className={linkClass}>My applications</NavLink>
          </>
        )}
        {user?.role === 'employer' && <NavLink to="/employer" className={linkClass}>Dashboard</NavLink>}
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden text-sm text-slate-600 sm:inline">{user.name}</span>
              <button className={btn.secondary} onClick={logout}>Sign out</button>
            </>
          ) : (
            <>
              <Link className={btn.secondary} to="/login">Sign in</Link>
              <Link className={btn.primary} to="/register">Create account</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

export function Layout() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-white focus:p-2">Skip to content</a>
      <Navbar />
      <main id="main" className="mx-auto max-w-6xl px-4 py-8"><Outlet /></main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-center text-xs text-slate-500">
        Job Finder is a portfolio project. Listings are fictional demo data.
      </footer>
    </>
  );
}

/** Wrap routes that need a signed-in user, optionally of a given role. */
export function Protected({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!canAccess(user, role)) return <Navigate to="/" replace />;
  return children;
}
