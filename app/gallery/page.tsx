import type { Metadata } from 'next';
import GallerySection from '@/components/GallerySection';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Event Gallery',
  description:
    'Browse photos from workshops, hardware builds, hackathons, and campus sessions hosted by IgniteX IoT Club, School of CSA, REVA University.',
};

export default function GalleryPage() {
  return <GallerySection isDedicatedPage />;
}
