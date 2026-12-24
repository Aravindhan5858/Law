import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { motion } from 'framer-motion';
import { useAuth, User } from '../context/AuthContext';

export default function AuthLoginForm({ role }: { role: User['role'] }) {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isAdmin = role === 'admin';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setLoading(true);
    try {
      const user = await login(email.trim(), password, role, rememberMe);
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/user/dashboard', { replace: true });
    } catch (requestError) {
      setError(axios.isAxiosError(requestError)
        ? requestError.response?.data?.error || 'Unable to sign in. Please try again.'
        : 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="modern-auth-page">
      <motion.section className="glass-card auth-form-card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
        <nav className="auth-role-switch" aria-label="Choose login type">
          <Link to="/login" className={`auth-role-btn ${!isAdmin ? 'active' : ''}`} aria-current={!isAdmin ? 'page' : undefined}>User Login</Link>
          <Link to="/admin-login" className={`auth-role-btn ${isAdmin ? 'active' : ''}`} aria-current={isAdmin ? 'page' : undefined}>Admin Login</Link>
        </nav>
        <header className="login-header">
          <h1 className="login-title">{isAdmin ? 'Admin Access' : 'Welcome back'}</h1>
          <div className="title-underline" />
          <p className="login-subtitle">{isAdmin ? 'Sign in with your authorized administrator account.' : 'Sign in to continue to your legal case advisor.'}</p>
        </header>
        <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="login-email">{isAdmin ? 'Admin email' : 'Email address'}</label>
          <input
            id="login-email"
            className="modern-input"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
          <label htmlFor="login-password">Password</label>
          <div className="auth-password-field">
            <input
              id="login-password"
              className="modern-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isAdmin ? 'current-password' : 'current-password'}
              required
              maxLength={128}
              value={password}
              onChange={event => setPassword(event.target.value)}
            />
            <button type="button" className="auth-password-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <div className="auth-login-options">
            <label className="auth-checkbox-label">
              <input type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)} />
              <span>Remember me</span>
            </label>
            <Link to={`/forgot-password${isAdmin ? '?role=admin' : ''}`}>Forgot password?</Link>
          </div>
          {error && <p className="admin-login-error" role="alert">{error}</p>}
          <button type="submit" className="modern-submit-btn" disabled={loading}>
            {loading ? 'Signing in…' : isAdmin ? 'Admin Login' : 'Login'}
          </button>
        </form>
        {!isAdmin && <p className="auth-form-footer">New to NyayaDesk? <Link to="/signup">Create an account</Link></p>}
        {isAdmin && <Link to="/auth" className="admin-back-link">Back to account choices</Link>}
      </motion.section>
    </main>
  );
}
