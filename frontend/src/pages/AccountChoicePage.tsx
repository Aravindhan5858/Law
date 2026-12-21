import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';

export default function AccountChoicePage() {
  return (
    <main className="account-choice-page">
      <div className="account-choice-orb account-choice-orb-one" />
      <div className="account-choice-orb account-choice-orb-two" />

      <motion.section
        className="account-choice-card"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
      >
        <div className="account-choice-brand">
          <img src="/assets/legal_case_mark.svg" alt="" />
          <span>NyayaDesk</span>
        </div>
        <div className="account-choice-header">
          <span>WELCOME</span>
          <h1>Choose how you want to continue</h1>
          <p>Sign in to your workspace or create a new user account.</p>
        </div>

        <div className="account-choice-grid">
          <Link to="/login" className="account-choice-option user-option">
            <div className="account-choice-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <div>
              <strong>User Login</strong>
              <span>Access your legal workspace</span>
            </div>
            <b aria-hidden="true">→</b>
          </Link>

          <Link to="/signup" className="account-choice-option create-option">
            <div className="account-choice-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="19" y1="8" x2="19" y2="14" />
                <line x1="16" y1="11" x2="22" y2="11" />
              </svg>
            </div>
            <div>
              <strong>Create Account</strong>
              <span>Register as a new user</span>
            </div>
            <b aria-hidden="true">→</b>
          </Link>

          <Link to="/admin-login" className="account-choice-option admin-option">
            <div className="account-choice-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <div>
              <strong>Admin Login</strong>
              <span>Manage contact messages</span>
            </div>
            <b aria-hidden="true">→</b>
          </Link>
        </div>
      </motion.section>
    </main>
  );
}
