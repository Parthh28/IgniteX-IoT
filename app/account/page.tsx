import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AccountEditor from '@/components/account/AccountEditor';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { mergeTeamMembers } from '@/lib/local-sandbox';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { TeamMember } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Member Account — IgniteX IoT Club',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AccountPage() {
  if (await isAdminAuthenticated()) {
    redirect('/admin');
  }

  if (!isSupabaseConfigured()) {
    redirect('/login');
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    redirect('/login');
  }

  const { data } = await supabase
    .from('team_members')
    .select('*')
    .or(`auth_user_id.eq.${user.id},member_email.eq.${user.email.toLowerCase()}`)
    .maybeSingle();

  const rawMember = (data as TeamMember) || null;
  const member = rawMember ? mergeTeamMembers([rawMember])[0] || rawMember : null;

  return <AccountEditor userEmail={user.email} member={member} />;
}
