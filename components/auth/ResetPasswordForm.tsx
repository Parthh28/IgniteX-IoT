'use client';

import { useActionState, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { updatePasswordAction } from '@/app/actions/auth';
import { createClient } from '@/lib/supabase/client';
import ActionLoadingOverlay from '@/components/ActionLoadingOverlay';
import styles from './Auth.module.css';

interface ResetPasswordFormProps {
  hasSession: boolean;
  linkExpired: boolean;
}

export default function ResetPasswordForm({
  hasSession: initialHasSession,
  linkExpired: initialLinkExpired,
}: ResetPasswordFormProps) {
  const [hasSession, setHasSession] = useState(initialHasSession);
  const [linkExpired, setLinkExpired] = useState(initialLinkExpired);
  const [verifyingHash, setVerifyingHash] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [state, formAction, isPending] = useActionState(
    updatePasswordAction,
    null
  );

  // Support implicit-flow hash recovery links (#access_token=...&type=recovery)
  useEffect(() => {
    if (initialHasSession) return;
    if (typeof window === 'undefined') return;

    const hash = window.location.hash;
    if (!hash || !hash.includes('access_token=')) return;

    const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');

    if (!accessToken || !refreshToken) return;

    setVerifyingHash(true);
    const supabase = createClient();
    supabase.auth
      .setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      })
      .then(({ error }) => {
        if (error) {
          setLinkExpired(true);
        } else {
          setHasSession(true);
          setLinkExpired(false);
          window.history.replaceState(null, '', '/reset-password');
        }
      })
      .finally(() => {
        setVerifyingHash(false);
      });
  }, [initialHasSession]);

  const hasMinLen = password.length >= 8;
  const hasUpperAndLower = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const passwordsMatch =
    password.length > 0 && confirmPassword.length > 0 && password === confirmPassword;

  const strengthScore =
    (hasMinLen ? 1 : 0) +
    (hasUpperAndLower ? 1 : 0) +
    (hasNumber ? 1 : 0) +
    (hasSymbol ? 1 : 0);

  const strengthLabel =
    password.length === 0
      ? ''
      : strengthScore <= 1
        ? 'Weak'
        : strengthScore === 2
          ? 'Fair'
          : strengthScore === 3
            ? 'Good'
            : 'Strong';

  const barClass =
    strengthScore <= 1
      ? styles.barWeak
      : strengthScore === 2
        ? styles.barFair
        : strengthScore === 3
          ? styles.barGood
          : styles.barStrong;

  const canSubmit = hasMinLen && passwordsMatch && !isPending;

  return (
    <section className={styles.page}>
      <ActionLoadingOverlay
        visible={isPending || verifyingHash}
        label={verifyingHash ? 'Verifying reset link...' : 'Updating password...'}
      />

      <div className={styles.card}>
        <div className={styles.header}>
          <Link href="/" className={styles.brandLink} aria-label="IgniteX IoT Home">
            <Image
              src="/logo.png"
              alt="IgniteX IoT Club logo"
              width={34}
              height={34}
              className={styles.brandLogo}
            />
            <span className={styles.brandName}>
              Ignite<span className={styles.brandX}>X</span>{' '}
              <span className={styles.brandIot}>IoT</span>
            </span>
          </Link>

          {state?.success ? (
            <>
              <div
                className={`${styles.statusIcon} ${styles.statusIconSuccess}`}
                aria-hidden="true"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h1 className={styles.heading}>Password updated</h1>
              <p className={styles.subtext}>
                You can now sign in with your new password
              </p>
            </>
          ) : linkExpired || !hasSession ? (
            <>
              <div
                className={`${styles.statusIcon} ${styles.statusIconError}`}
                aria-hidden="true"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <h1 className={styles.heading}>
                {linkExpired ? 'Reset link expired' : 'Reset link required'}
              </h1>
              <p className={styles.subtext}>
                {linkExpired
                  ? 'This link is invalid or has already been used'
                  : 'Request a password reset email to continue'}
              </p>
            </>
          ) : (
            <>
              <h1 className={styles.heading}>Set new password</h1>
              <p className={styles.subtext}>
                Choose a strong password for your IgniteX IoT account
              </p>
            </>
          )}
        </div>

        {state?.success ? (
          <div className={styles.form}>
            <p className={styles.alertSuccess} role="status">
              {state.message}
            </p>
            <Link
              href="/login"
              className={styles.submitBtn}
              style={{ textAlign: 'center', textDecoration: 'none' }}
            >
              Continue to Sign in &rarr;
            </Link>
          </div>
        ) : linkExpired || !hasSession ? (
          <div className={styles.form}>
            <Link
              href="/forgot-password"
              className={styles.submitBtn}
              style={{ textAlign: 'center', textDecoration: 'none' }}
            >
              Request new reset link
            </Link>
          </div>
        ) : (
          <form action={formAction} className={styles.form}>
            <div className={styles.field}>
              <label htmlFor="new-password" className={styles.label}>
                New Password
              </label>
              <div className={styles.inputWrap}>
                <input
                  id="new-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoFocus
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className={`${styles.input} ${styles.inputWithBtn}`}
                  disabled={isPending}
                />
                <button
                  type="button"
                  className={styles.togglePw}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {password.length > 0 && (
                <div className={styles.strengthWrap}>
                  <div className={styles.strengthBars} aria-hidden="true">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`${styles.strengthBar} ${
                          strengthScore >= step ? barClass : ''
                        }`}
                      />
                    ))}
                  </div>
                  <div className={styles.strengthMeta}>
                    <span>Password strength</span>
                    <span>{strengthLabel}</span>
                  </div>
                </div>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="confirm-password" className={styles.label}>
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                name="confirm_password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className={styles.input}
                disabled={isPending}
              />
            </div>

            <ul className={styles.rulesList} aria-label="Password requirements">
              <li
                className={`${styles.ruleItem} ${hasMinLen ? styles.rulePassed : ''}`}
              >
                <span className={styles.ruleDot} aria-hidden="true" />
                <span>At least 8 characters</span>
              </li>
              <li
                className={`${styles.ruleItem} ${
                  hasUpperAndLower ? styles.rulePassed : ''
                }`}
              >
                <span className={styles.ruleDot} aria-hidden="true" />
                <span>Uppercase &amp; lowercase letters (recommended)</span>
              </li>
              <li
                className={`${styles.ruleItem} ${hasNumber ? styles.rulePassed : ''}`}
              >
                <span className={styles.ruleDot} aria-hidden="true" />
                <span>Includes a number (recommended)</span>
              </li>
              <li
                className={`${styles.ruleItem} ${
                  passwordsMatch ? styles.rulePassed : ''
                }`}
              >
                <span className={styles.ruleDot} aria-hidden="true" />
                <span>Passwords match</span>
              </li>
            </ul>

            {state && !state.success && (
              <p className={styles.alertError} role="alert">
                {state.message}
              </p>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className={styles.submitBtn}
            >
              {isPending && <span className={styles.spinner} aria-hidden="true" />}
              <span>{isPending ? 'Updating...' : 'Update password'}</span>
            </button>
          </form>
        )}

        <div className={styles.footer}>
          <Link href="/login" className={styles.homeLink}>
            &larr; Back to sign in
          </Link>
        </div>
      </div>
    </section>
  );
}
