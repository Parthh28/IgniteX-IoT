import Link from 'next/link';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { mergePhotos } from '@/lib/local-sandbox';
import { EventPhoto } from '@/lib/types';
import GalleryClient from './GalleryClient';
import { Reveal } from './MotionKit';
import styles from './GallerySection.module.css';

interface GallerySectionProps {
  limit?: number;
  isDedicatedPage?: boolean;
}

export default async function GallerySection({
  limit,
  isDedicatedPage = false,
}: GallerySectionProps = {}) {
  let photos: EventPhoto[] = [];

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('event_photos')
        .select('*')
        .order('order_index', { ascending: true })
        .order('created_at', { ascending: false });

      if (!error && data) {
        photos = data as EventPhoto[];
      }
    } catch (err) {
      console.error('Error fetching event photos:', err);
    }
  }

  photos = mergePhotos(photos);
  const totalCount = photos.length;
  const visiblePhotos =
    typeof limit === 'number' && limit > 0 ? photos.slice(0, limit) : photos;
  const hasMore = typeof limit === 'number' && totalCount > limit;

  return (
    <section
      id="gallery"
      className={`${styles.section} ${isDedicatedPage ? styles.dedicatedPage : ''}`}
    >
      <div className="container">
        <Reveal>
          <div className={styles.splitHeader}>
            <div className={styles.header}>
              <p className={styles.categoryTag}>Event Gallery</p>
              {isDedicatedPage ? (
                <h1 className={styles.title}>Moments from Our Labs &amp; Events</h1>
              ) : (
                <h2 className={styles.title}>Moments from Our Labs &amp; Events</h2>
              )}
              <p className={styles.subtitle}>
                Snapshots from workshops, hardware builds, hackathons, and campus
                sessions. Click any photo to view full size.
              </p>
            </div>

            {hasMore && (
              <Link href="/gallery" className={styles.sectionLink}>
                <span>View all photos ({totalCount})</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            )}
          </div>
        </Reveal>

        <GalleryClient photos={visiblePhotos} />

        {hasMore && (
          <div className={styles.moreWrap}>
            <Link href="/gallery" className={styles.viewAllBtn}>
              <span>View Full Gallery ({totalCount} Photos)</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
