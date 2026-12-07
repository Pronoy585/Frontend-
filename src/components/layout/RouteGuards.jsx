import { Navigate, useLocation } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, Spinner } from '../ui/Display';

export function FullScreenLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas">
      <div className="flex flex-col items-center gap-3"><Spinner className="h-8 w-8" /><p className="text-sm text-ink-500">Loading…</p></div>
    </div>
  );
}

/** Requires a logged-in user; otherwise redirects to /login and remembers where to go back to. */
export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

export function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

/** Hides a page the role has no permission for (the API enforces this too). */
export function RequirePermission({ perm, children }) {
  const { can } = useAuth();
  const perms = Array.isArray(perm) ? perm : [perm];
  if (!can(...perms)) {
    return <div className="card"><EmptyState icon={ShieldOff} title="You don't have access to this page" message="Ask an administrator to grant the required permission to your role." /></div>;
  }
  return children;
}
