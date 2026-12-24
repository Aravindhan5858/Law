import { FormEvent, useState } from 'react';
import axios from 'axios';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';

export default function PasswordRecoveryPage({ reset = false }: { reset?: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const token = new URLSearchParams(location.search).get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    setError('');
    if (reset && !/(?=.{10,128}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/.test(password)) {
      setError('Use at least 10 characters with upper- and lowercase letters, a number, and a symbol.');
      return;
    }
    if (reset && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const response = await axios.post(
        `${API_BASE_URL}/auth/${reset ? 'reset-password' : 'forgot-password'}`,
        reset ? { token, password, confirmPassword } : { email: email.trim() },
        { headers: { 'X-Requested-With': 'XMLHttpRequest' } },
      );
      if (reset) {
        setMessage(response.data.message);
        window.setTimeout(() => navigate('/login', { replace: true }), 1200);
      } else {
        setMessage(response.data.message);
      }
    } catch (requestError) {
      setError(axios.isAxiosError(requestError)
        ? requestError.response?.data?.error || 'Unable to process your request. Please try again.'
        : 'Unable to process your request. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="modern-auth-page">
      <section className="glass-card auth-form-card">
        <header className="login-header">
          <h1 className="login-title">{reset ? 'Reset password' : 'Forgot password?'}</h1>
          <div className="title-underline" />
          <p className="login-subtitle">{reset ? 'Choose a new password for your account.' : 'Enter your email and we’ll send a secure reset link if an account exists.'}</p>
        </header>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          {!reset ? (
            <>
              <label htmlFor="recovery-email">Email address</label>
              <input id="recovery-email" className="modern-input" type="email" autoComplete="email" maxLength={254} required value={email} onChange={event => setEmail(event.target.value)} />
            </>
          ) : (
            <>
              <label htmlFor="new-password">New password</label>
              <input id="new-password" className="modern-input" type="password" autoComplete="new-password" maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} />
              <label htmlFor="confirm-new-password">Confirm new password</label>
              <input id="confirm-new-password" className="modern-input" type="password" autoComplete="new-password" maxLength={128} required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} />
            </>
          )}
          {error && <p className="admin-login-error" role="alert">{error}</p>}
          {message && <p className="auth-success-message" role="status">{message}</p>}
          <button type="submit" className="modern-submit-btn" disabled={loading || (reset && !token)}>{loading ? 'Please wait…' : reset ? 'Reset Password' : 'Send Reset Link'}</button>
        </form>
        <Link to="/login" className="admin-back-link">Back to login</Link>
      </section>
    </main>
  );
}
