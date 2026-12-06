'use client';

import { useActionState, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { requestPasswordResetAction } from '@/app/actions/auth';
import ActionLoadingOverlay from '@/components/ActionLoadingOverlay';
import styles from './Auth.module.css';

const RESEND_COOLDOWN_SECONDS = 60;

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [state, formAction, isPending] = useActionState(
    requestPasswordResetAction,
    null
  );

  useEffect(() => {
    if (state?.success && email.trim()) {
      setSentEmail(email.trim().toLowerCase());
      setCooldown(RESEND_COOLDOWN_SECONDS);
    }
  }, [state, email]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  return (
    <section className={styles.page}>
      <ActionLoadingOverlay
        visible={isPending}
        label="Sending reset link..."
        sublabel="Connecting to Supabase Auth"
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

          {sentEmail ? (
            <>
              <div className={styles.statusIcon} aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </div>
              <h1 className={styles.heading}>Check your email</h1>
              <p className={styles.subtext}>
                We&apos;ve sent a secure password reset link
              </p>
            </>
          ) : (
            <>
              <h1 className={styles.heading}>Forgot password?</h1>
              <p className={styles.subtext}>
                Enter your Admin or Member email to receive a secure Supabase reset link
              </p>
            </>
          )}
        </div>

        {sentEmail ? (
          <div className={styles.sentBox}>
            <div className={styles.sentEmail}>{sentEmail}</div>
            <p className={styles.sentHint}>
              Open the email and click the reset link to choose a new password. If you
              don&apos;t see it within a minute, check your spam or promotions folder.
            </p>

            {state && !state.success && (
              <p className={styles.alertError} role="alert">
                {state.message}
              </p>
            )}

            <form action={formAction}>
              <input type="hidden" name="email" value={sentEmail} />
              <button
                type="submit"
                disabled={isPending || cooldown > 0}
                className={styles.secondaryBtn}
              >
                {cooldown > 0
                  ? `Resend email in ${cooldown}s`
                  : isPending
                    ? 'Resending...'
                    : 'Resend reset email'}
              </button>
            </form>

            <button
              type="button"
              className={styles.backBtn}
              onClick={() => {
                setSentEmail(null);
                setCooldown(0);
              }}
            >
              Use a different email address
            </button>
          </div>
        ) : (
          <form action={formAction} className={styles.form}>
            <div className={styles.field}>
              <label htmlFor="forgot-email" className={styles.label}>
                Email address
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="revaiotclub@gmail.com or member email"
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
              <span>{isPending ? 'Sending...' : 'Send reset link'}</span>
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

