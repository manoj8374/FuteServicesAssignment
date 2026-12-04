import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useStores } from '../stores/RootStore.js';
import { capitalise } from '../utils/format.js';

// Page shell: organisation branding, navigation for the user's role, logout.
const Layout = observer(function Layout() {
  const { auth, alerts } = useStores();
  const navigate = useNavigate();
  const { user, organisation } = auth;

  // Load alerts once per login so the badge in the header is correct.
  useEffect(() => {
    if (auth.hasDepartment) alerts.load();
  }, [auth.hasDepartment, user?.id, alerts]);

  async function handleLogout() {
    await auth.logout();
    navigate('/login', { replace: true });
  }

  // During logout the session is cleared a moment before this unmounts.
  if (!user) return null;

  return (
    // The organisation's colour drives the whole theme through one CSS variable.
    <div className="app" style={{ '--brand': organisation.brandColor }}>
      <header className="header">
        <div className="header-brand">
          <span className="header-logo">{organisation.logoText}</span>
          <span className="header-product">Project Change Desk</span>
        </div>
        <nav className="nav" aria-label="Main">
          <NavLink to="/projects">Projects</NavLink>
          {auth.canSeeWorkflow && <NavLink to="/review">Pending review</NavLink>}
          <NavLink to="/feed">Approved changes</NavLink>
          {auth.hasDepartment && (
            <NavLink to="/alerts">
              Alerts
              {alerts.unreadCount > 0 && (
                <span className="badge badge-count" data-testid="alert-badge">
                  {alerts.unreadCount}
                </span>
              )}
            </NavLink>
          )}
          {auth.canSeeWorkflow && <NavLink to="/decisions">Decision history</NavLink>}
        </nav>
        <div className="header-user">
          <span>
            {user.fullName} <span className="muted">({capitalise(user.role)})</span>
          </span>
          <button type="button" className="button button-ghost" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
});

export default Layout;
