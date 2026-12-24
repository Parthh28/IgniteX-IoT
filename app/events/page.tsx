import type { Metadata } from 'next';
import EventsSection from '@/components/EventsSection';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Events & Workshops',
  description:
    'Explore upcoming workshops, hackathons, competitions, and past technical sessions hosted by IgniteX IoT Club, School of CSA, REVA University.',
};

export default function EventsPage() {
  return <EventsSection />;
}

