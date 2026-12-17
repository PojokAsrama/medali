import styles from "./waiting-part.module.css";

/** What a part says while its numbers load. */
export const WAITING_WORDS = "Memuat…";

/**
 * The place a part's numbers will take, while they load: as high as a
 * panel, or as a table of a page of rows when `tall`.
 */
export function WaitingBlock({ tall = false }: { tall?: boolean }) {
  const look = tall ? `${styles.block} ${styles.tall}` : styles.block;
  return <div className={look}>{WAITING_WORDS}</div>;
}
