import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useStores } from '../stores/RootStore.js';

const LoginPage = observer(function LoginPage() {
  const { auth } = useStores();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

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
    </div>
  );
});

export default LoginPage;
