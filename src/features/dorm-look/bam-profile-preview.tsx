import styles from "./bam-profile-preview.module.css";

const BAM_PROFILE_ADDRESS = "https://profil-bam.vercel.app";

/**
 * A slim picture of the BAM profile web that opens it in a tab of its
 * own. A picture, not the web inside a frame: the BAM web refuses to be
 * shown inside another web, which keeps its admin page safe.
 */
export function BamProfilePreview() {
  return (
    <a
      className={styles.preview}
      href={BAM_PROFILE_ADDRESS}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className={styles.inside}>
        <span className={styles.words}>
          <span className={styles.title}>Profil BAM PKN STAN</span>
          <span>
            Kenali pengurus, program, dan kehidupan di asrama, lengkap dengan
            gedung asrama dalam 3D.
          </span>
          <span className={styles.open}>Buka di tab baru ↗</span>
        </span>
        <span className={styles.picture} />
      </span>
    </a>
  );
}
