import styles from "./dorm-home.module.css";

/** The lines of the icon of each part of Asrama, by its address. */
const PART_LINES: Partial<Record<string, string>> = {
  kegiatan: "M4 6h16v14H4zM4 10.5h16M8 3.5V8M16 3.5V8M8 14.5h3M13.5 14.5H16",
  izin: "M13 4H6v16h7M10 12h10M16.5 8.5 20 12l-3.5 3.5",
  kaping:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M15.5 9.5l2 2 3.5-4",
  bersih: "M12 3v10M7.5 13h9l2 7.5h-13zM10 17v3.5M14 17v3.5",
  pel: "M12 3.5 19.5 6v6c0 4.5-3 7.5-7.5 9-4.5-1.5-7.5-4.5-7.5-9V6zM12 8.5v4.5M12 16v.5",
  rusak: "M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5L15 12l-3-3z",
};

/** The icon beside the name of a part, which says nothing the name does not. */
export function DormPartIcon({ part }: { part: string }) {
  return (
    <span className={styles.iconBox}>
      <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
        <path d={PART_LINES[part]} />
      </svg>
    </span>
  );
}
