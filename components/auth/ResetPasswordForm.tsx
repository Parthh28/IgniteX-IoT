'use client';

import { useActionState, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { updatePasswordAction } from '@/app/actions/auth';
import styles from './Auth.module.css';

interface ResetPasswordFormProps {
  hasSession: boolean;
  linkExpired: boolean;
}

export default function ResetPasswordForm({
  hasSession,
  linkExpired,
}: ResetPasswordFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [state, formAction, isPending] = useActionState(
    updatePasswordAction,
    null
  );

  return (
    <section className={styles.page}>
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

          <h1 className={styles.heading}>Set new password</h1>
          <p className={styles.subtext}>
            {state?.success
              ? 'Your password has been updated'
              : 'Choose a strong password for your club account'}
          </p>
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
            <p className={styles.alertError} role="alert">
              {linkExpired
                ? 'This password reset link is invalid or has expired. Please request a new one.'
                : 'Open the password reset link sent to your email to set a new password.'}
            </p>
            <Link
              href="/login"
              className={styles.submitBtn}
              style={{ textAlign: 'center', textDecoration: 'none' }}
            >
              Back to Sign in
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
                placeholder="Re-enter your new password"
                className={styles.input}
                disabled={isPending}
              />
            </div>

            {state && !state.success && (
              <p className={styles.alertError} role="alert">
                {state.message}
              </p>
            )}

            <button
              type="submit"
              disabled={isPending}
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

