import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useStores } from '../stores/RootStore.js';
import { capitalise } from '../utils/format.js';

const LoginPage = observer(function LoginPage() {
  const { auth } = useStores();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    auth.loadDemoAccounts();
  }, [auth]);

  // Where the user was heading before being asked to log in.
  const destination = location.state?.from ?? '/projects';

  if (auth.status === 'checking') return <p className="page-status">Loading…</p>;
  if (auth.isLoggedIn) return <Navigate to={destination} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    const loggedIn = await auth.login(email.trim(), password);
    if (loggedIn) navigate(destination, { replace: true });
  }

  return (
    <div className="login">
      <form className="card login-card" onSubmit={handleSubmit}>
        <h1>Project Change Desk</h1>
        <p className="muted">Log in with your organisation account.</p>

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {auth.error && (
          <p className="message message-error" role="alert">
            {auth.error}
          </p>
        )}

        <button type="submit" className="button button-primary" disabled={auth.isSubmitting}>
          {auth.isSubmitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      {auth.demoAccounts.length > 0 && (
        <section className="card login-card demo-accounts" aria-label="Test accounts">
          <h2>Test accounts</h2>
          <p className="muted">
            Synthetic demo data. Every account uses the password <code>{auth.demoPassword}</code>.
            Choose one to fill in the form.
          </p>
          <ul>
            {auth.demoAccounts.map((account) => (
              <li key={account.email}>
                <div>
                  <strong>{account.fullName}</strong>
                  <span className="muted"> · {capitalise(account.role)}</span>
                  <div className="muted">{account.email}</div>
                </div>
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(auth.demoPassword);
                  }}
                >
                  Use
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
});

export default LoginPage;
