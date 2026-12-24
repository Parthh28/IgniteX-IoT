import type { Metadata } from 'next';
import TeamSection from '@/components/TeamSection';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Team',
  description:
    'Meet the faculty coordinators, student leads, and team coordinators of IgniteX IoT Club under the School of CSA, REVA University.',
};

export default function TeamPage() {
  return <TeamSection />;
}

