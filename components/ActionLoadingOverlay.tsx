'use client';

import styles from './ActionLoadingOverlay.module.css';

interface ActionLoadingOverlayProps {
  visible: boolean;
  label?: string;
  sublabel?: string;
}

export default function ActionLoadingOverlay({
  visible,
  label = 'Saving changes...',
  sublabel = 'Please wait a moment',
}: ActionLoadingOverlayProps) {
  if (!visible) return null;

  return (
    <div
      className={styles.backdrop}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className={styles.card}>
        <div className={styles.spinnerWrap} aria-hidden="true">
          <span className={styles.ringOuter} />
          <span className={styles.ringInner} />
        </div>
        <p className={styles.label}>{label}</p>
        <p className={styles.sub}>{sublabel}</p>
      </div>
    </div>
  );
}

