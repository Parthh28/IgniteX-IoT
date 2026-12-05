import type { Metadata } from 'next';
import ResetPasswordForm from '@/components/auth/ResetPasswordForm';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Reset Password — IgniteX IoT Club',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const linkExpired = params.error === 'expired';
  let hasSession = false;

  if (isSupabaseConfigured() && !linkExpired) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      hasSession = Boolean(user);
    } catch {
      hasSession = false;
    }
  }

  return (
    <ResetPasswordForm hasSession={hasSession} linkExpired={linkExpired} />
  );
}

