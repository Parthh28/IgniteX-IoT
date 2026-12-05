'use client';

import { useActionState, useState } from 'react';
import { adminLogin } from '@/app/actions/admin';
import { requestPasswordResetAction } from '@/app/actions/auth';
import styles from './Admin.module.css';

interface AdminLoginProps {
  isConfigured: boolean;
  showDummyAdminHint?: boolean;
  dummyAdminEmail?: string;
}

export default function AdminLogin({
  isConfigured,
  showDummyAdminHint = false,
  dummyAdminEmail = 'revaiotclub@gmail.com',
}: AdminLoginProps) {
  const [view, setView] = useState<'signin' | 'reset'>('signin');
  const [state, formAction, isPending] = useActionState(adminLogin, null);
  const [resetState, resetAction, isResetting] = useActionState(
    requestPasswordResetAction,
    null
  );

  return (
    <div className={styles.loginWrap}>
      <div className={styles.loginCard}>
        <p className={styles.eyebrow}>IgniteX Control Center</p>
        <h1 className={styles.loginTitle}>
          {view === 'signin' ? 'Admin Sign In' : 'Reset Admin Password'}
        </h1>
        <p className={styles.loginSub}>
          {view === 'signin'
            ? 'Sign in with your administrator credentials to manage events, team members, registrations, and inquiries.'
            : 'Enter your administrator email to receive a password reset link.'}
        </p>

        {!isConfigured ? (
          <div className={styles.banner}>
            <strong>Setup required:</strong> Add <code>ADMIN_PASSWORD</code> to your{' '}
            <code>.env.local</code> (or Vercel Environment Variables) to unlock the admin console.
          </div>
        ) : view === 'signin' ? (
          <form action={formAction} className={styles.form}>
            <div className={styles.field}>
              <label htmlFor="admin-email" className={styles.label}>
                Admin Email
              </label>
              <input
                id="admin-email"
                name="email"
                type="email"
                required
                defaultValue={showDummyAdminHint ? dummyAdminEmail : ''}
                placeholder="revaiotclub@gmail.com"
                className={styles.input}
              />
            </div>

            <div className={styles.field}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <label htmlFor="admin-password" className={styles.label}>
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setView('reset')}
                  style={{
                    fontSize: '0.78rem',
                    color: 'var(--accent-primary)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <input
                id="admin-password"
                name="password"
                type="password"
                required
                autoFocus
                placeholder="Enter admin password"
                className={styles.input}
              />
            </div>

            {state && !state.success && (
              <p className={styles.feedbackError}>{state.message}</p>
            )}

            <button
              type="submit"
              disabled={isPending}
              className={styles.primaryBtn}
            >
              {isPending ? 'Verifying...' : 'Sign In to Console'}
            </button>
          </form>
        ) : (
          <form action={resetAction} className={styles.form}>
            <div className={styles.field}>
              <label htmlFor="admin-reset-email" className={styles.label}>
                Admin Email
              </label>
              <input
                id="admin-reset-email"
                name="email"
                type="email"
                required
                defaultValue={dummyAdminEmail}
                placeholder="revaiotclub@gmail.com"
                className={styles.input}
                disabled={isResetting}
              />
            </div>

            {resetState && (
              <p
                className={
                  resetState.success
                    ? styles.feedbackSuccess
                    : styles.feedbackError
                }
              >
                {resetState.message}
              </p>
            )}

            <button
              type="submit"
              disabled={isResetting}
              className={styles.primaryBtn}
            >
              {isResetting ? 'Sending...' : 'Send Reset Link'}
            </button>

            <button
              type="button"
              onClick={() => setView('signin')}
              className={styles.secondaryBtn}
            >
              &larr; Back to Admin Sign In
            </button>
          </form>
        )}

        {showDummyAdminHint && (
          <div className={styles.banner} style={{ marginTop: '16px', marginBottom: 0 }}>
            <strong>Local Dev Dummy Admin:</strong>
            <br />
            Email: <code>{dummyAdminEmail}</code>
            <br />
            Password: <code>IgniteX@2026</code>
          </div>
        )}
      </div>
    </div>
  );
}
