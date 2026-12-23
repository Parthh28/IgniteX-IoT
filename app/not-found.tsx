import Link from 'next/link';
import styles from './not-found.module.css';

export default function NotFound() {
  return (
    <section className={styles.page}>
      <div className={styles.card}>
        <span className={styles.code}>Error 404</span>
        <h1 className={styles.title}>Page not found</h1>
        <p className={styles.desc}>
          The link you followed may be broken or the page may have moved. Head back to the
          IgniteX IoT Club homepage or explore upcoming events.
        </p>
        <div className={styles.actions}>
          <Link href="/" className={styles.primaryBtn}>
            <span>Back to Home</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
          <Link href="/events" className={styles.secondaryBtn}>
            Explore Events
          </Link>
        </div>
      </div>
    </section>
  );
}
