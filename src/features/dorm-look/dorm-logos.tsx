import styles from "./dorm-logos.module.css";

const CAMPUS_LOGOS = [
  { name: "Politeknik Keuangan Negara STAN", look: styles.campus },
  { name: "Unit Pembangunan Karakter", look: styles.unit },
  { name: "Badan Asrama Mahasiswa", look: styles.board },
];

/** The logos at the top of every page of Asrama: PKN STAN, UPK and BAM, and My Dorm at the right. */
export function DormLogos() {
  return (
    <div className={styles.logos}>
      <div className={styles.owners}>
        {CAMPUS_LOGOS.map(({ name, look }) => (
          <span
            key={name}
            className={`${styles.logo} ${look}`}
            role="img"
            aria-label={`Logo ${name}`}
            title={name}
          />
        ))}
      </div>
      <div className={styles.dorm}>
        <span className={styles.name}>
          My Dorm<span className={styles.by}>by MEDALI</span>
        </span>
        <span
          className={`${styles.logo} ${styles.myDorm}`}
          role="img"
          aria-label="Logo My Dorm"
        />
      </div>
    </div>
  );
}
