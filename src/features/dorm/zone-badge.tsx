import { toneBadge } from "@/ui/tone-badge";
import { zoneOf, zoneWords } from "./point-zones";
import styles from "./zone-badge.module.css";

/** A semester's points with their zone, such as "45 poin · Kuning (SP 1)". */
export function ZoneBadge({ points }: { points: number }) {
  const zone = zoneOf(points);
  return (
    <span className={toneBadge("plain")}>
      <i className={`${styles.swatch} ${styles[zone]}`} />
      {points} poin · {zoneWords(zone)}
    </span>
  );
}
