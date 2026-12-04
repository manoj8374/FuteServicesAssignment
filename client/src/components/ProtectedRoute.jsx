import { observer } from 'mobx-react-lite';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useStores } from '../stores/RootStore.js';

// Renders child routes only for a logged-in user; otherwise sends them to
// the login page and remembers where they were going.
export const RequireAuth = observer(function RequireAuth() {
  const { auth } = useStores();
  const location = useLocation();

  if (auth.status === 'checking') return <p className="page-status">Loading…</p>;
  if (!auth.isLoggedIn) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
});

// Renders child routes only for the listed roles.
export const RequireRole = observer(function RequireRole({ roles }) {
  const { auth } = useStores();
  if (!roles.includes(auth.role)) {
    return (
      <section>
        <h1>No permission</h1>
        <p className="message message-error" role="alert">
          You do not have permission to view this page.
        </p>
      </section>
    );
  }
  return <Outlet />;
});
