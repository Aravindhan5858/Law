import React, { useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => sessionStorage.getItem('adminToken') || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!token.trim()) {
      setError('Enter your admin access token.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await axios.get(`${API_BASE_URL}/admin/contact-messages/unread-count`, {
        headers: { Authorization: `Bearer ${token.trim()}` },
      });
      sessionStorage.setItem('adminToken', token.trim());
      window.dispatchEvent(new Event('admin-token-updated'));
      navigate('/admin/contact-messages');
    } catch (requestError) {
      setError(
        axios.isAxiosError(requestError)
          ? requestError.response?.data?.error || 'Invalid or expired admin access token.'
          : 'Unable to verify admin access.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="modern-auth-page">
      <div className="gradient-circle" />
      <motion.section
        className="glass-card admin-login-card"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
      >
        <nav className="auth-role-switch" aria-label="Choose login type">
          <Link to="/login" className="auth-role-btn">User Login</Link>
          <Link to="/admin-login" className="auth-role-btn active" aria-current="page">Admin Login</Link>
        </nav>
        <div className="login-header">
          <h1 className="login-title">Admin Access</h1>
          <div className="title-underline" />
          <p className="login-subtitle">Enter the authorized admin access token</p>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label htmlFor="admin-access-token">Admin access token</label>
          <input
            id="admin-access-token"
            type="password"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            className="modern-input"
            placeholder="Paste your admin JWT"
            autoComplete="current-password"
          />
          {error && <p className="admin-login-error" role="alert">{error}</p>}
          <button type="submit" className="modern-submit-btn" disabled={loading}>
            {loading ? 'Verifying...' : 'Sign in to Admin'}
          </button>
        </form>
        <Link to="/auth" className="admin-back-link">← Back to login choices</Link>
      </motion.section>
    </main>
  );
}
