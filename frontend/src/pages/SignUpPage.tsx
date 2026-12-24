import { FormEvent, useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { API_BASE_URL } from '../config/api';

export default function SignUpPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function update(field: keyof typeof form, value: string) {
    setForm(current => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (form.fullName.trim().length < 2) return setError('Enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Enter a valid email address.');
    if (!/^[+()\-\s\d]{7,30}$/.test(form.phone.trim()) || form.phone.replace(/\D/g, '').length < 7) return setError('Enter a valid phone number.');
    if (!/(?=.{10,128}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/.test(form.password)) {
      return setError('Use at least 10 characters with upper- and lowercase letters, a number, and a symbol.');
    }
    if (form.password !== form.confirmPassword) return setError('Passwords do not match.');
    if (!agreeToTerms) return setError('Please agree to the terms and conditions.');

    setLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/auth/register`, { ...form, email: form.email.trim(), agreeToTerms }, {
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      navigate('/login?registered=1', { replace: true });
    } catch (requestError) {
      setError(axios.isAxiosError(requestError)
        ? requestError.response?.data?.error || 'Unable to create your account. Please try again.'
        : 'Unable to create your account. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="modern-auth-page">
      <motion.section className="glass-card glass-card-signup auth-form-card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
        <nav className="auth-role-switch" aria-label="Account actions">
          <Link to="/signup" className="auth-role-btn active" aria-current="page">Create Account</Link>
          <Link to="/login" className="auth-role-btn">User Login</Link>
        </nav>
        <header className="login-header">
          <h1 className="login-title">Create your account</h1>
          <div className="title-underline" />
          <p className="login-subtitle">Start managing your legal case guidance securely.</p>
        </header>
        <form className="admin-login-form auth-signup-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="signup-name">Full name</label>
          <input id="signup-name" className="modern-input" autoComplete="name" maxLength={120} required value={form.fullName} onChange={event => update('fullName', event.target.value)} />
          <label htmlFor="signup-email">Email address</label>
          <input id="signup-email" className="modern-input" type="email" autoComplete="email" maxLength={254} required value={form.email} onChange={event => update('email', event.target.value)} />
          <label htmlFor="signup-phone">Phone number</label>
          <input id="signup-phone" className="modern-input" type="tel" autoComplete="tel" maxLength={30} required value={form.phone} onChange={event => update('phone', event.target.value)} />
          <label htmlFor="signup-password">Password</label>
          <div className="auth-password-field">
            <input id="signup-password" className="modern-input" type={showPassword ? 'text' : 'password'} autoComplete="new-password" maxLength={128} required value={form.password} onChange={event => update('password', event.target.value)} />
            <button type="button" className="auth-password-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
          </div>
          <label htmlFor="signup-confirm-password">Confirm password</label>
          <input id="signup-confirm-password" className="modern-input" type="password" autoComplete="new-password" maxLength={128} required value={form.confirmPassword} onChange={event => update('confirmPassword', event.target.value)} />
          <label className="auth-checkbox-label auth-terms-label">
            <input type="checkbox" checked={agreeToTerms} onChange={event => setAgreeToTerms(event.target.checked)} />
            <span>I agree to the terms and conditions.</span>
          </label>
          {error && <p className="admin-login-error" role="alert">{error}</p>}
          <button type="submit" className="modern-submit-btn" disabled={loading}>{loading ? 'Creating account…' : 'Create Account'}</button>
        </form>
      </motion.section>
    </main>
  );
}
