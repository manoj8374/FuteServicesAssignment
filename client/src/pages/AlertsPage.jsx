import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import StatusMessage from '../components/StatusMessage.jsx';
import { useStores } from '../stores/RootStore.js';
import { capitalise, formatDateTime } from '../utils/format.js';

// Alerts created when a change affecting the user's department is approved.
const AlertsPage = observer(function AlertsPage() {
  const { auth, alerts } = useStores();

  useEffect(() => {
    if (auth.hasDepartment) alerts.load();
  }, [auth.hasDepartment, alerts]);

  if (!auth.hasDepartment) {
    return (
      <section>
        <h1>Alerts</h1>
        <p className="page-status">
          Your account is not assigned to a department, so it does not receive alerts.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h1>{capitalise(auth.user.department)} alerts</h1>
      <StatusMessage
        loading={alerts.loading && alerts.alerts.length === 0}
        error={alerts.error}
        onRetry={() => alerts.load()}
        empty={alerts.alerts.length === 0}
        emptyText="No alerts for your department yet."
      />
      <ul className="alert-list">
        {alerts.alerts.map((alert) => (
          <li key={alert.id} className={`card alert ${alert.isRead ? 'alert-read' : 'alert-unread'}`} data-testid="alert">
            <div>
              <p>{alert.message}</p>
              <p className="muted">
                <Link to={`/projects/${alert.projectId}`}>{alert.projectName}</Link> ·{' '}
                {formatDateTime(alert.createdAt)}
              </p>
            </div>
            {alert.isRead ? (
              <span className="muted">Read</span>
            ) : (
              <button type="button" className="button button-small" onClick={() => alerts.markRead(alert.id)}>
                Mark as read
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
});

export default AlertsPage;
