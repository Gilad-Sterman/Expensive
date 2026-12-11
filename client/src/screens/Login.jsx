import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import { login, signup } from '../store/authSlice.js';

export default function Login() {
  const dispatch = useDispatch();
  const { user, status, error } = useSelector((s) => s.auth);
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [baseCurrency, setBaseCurrency] = useState('USD');

  if (user) return <Navigate to="/" replace />;

  const submit = (e) => {
    e.preventDefault();
    if (mode === 'login') dispatch(login({ email, password }));
    else dispatch(signup({ email, password, fullName, baseCurrency }));
  };

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Expensive</h1>
        <p className="muted">Track less. Save more.</p>

        {mode === 'signup' && (
          <>
            <input type="text" placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <select value={baseCurrency} onChange={(e) => setBaseCurrency(e.target.value)}>
              <option value="USD">USD ($)</option>
              <option value="ILS">ILS (₪)</option>
            </select>
          </>
        )}
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="btn btn--primary" disabled={status === 'loading'}>
          {status === 'loading' ? '…' : mode === 'login' ? 'Log in' : 'Create account'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
        </button>
      </form>
    </div>
  );
}
