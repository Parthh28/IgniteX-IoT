import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AuthForm from '@/components/auth/AuthForm';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Login — IgniteX IoT Club',
  description:
    'Authorized member and administrator login for IgniteX IoT Club.',
};

export default async function LoginPage() {
  if (await isAdminAuthenticated()) {
    redirect('/admin');
  }

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect('/account');
    }
  }

  return <AuthForm />;
}
