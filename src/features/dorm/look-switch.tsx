import Link from "next/link";
import styles from "./activities.module.css";
import { type ActivitiesParams, activitiesAddress } from "./activities-address";

/**
 * The switch between the two looks of the schedule. Harian opens the day
 * Mingguan was opened from, however many weeks were stepped since.
 */
export function LookSwitch({
  view,
  day,
  from,
  today,
}: {
  view: "harian" | "mingguan";
  /** The day shown, or a day of the week shown. */
  day: string;
  /** The day Mingguan was opened from, or null when it is `day`. */
  from: string | null;
  today: string;
}) {
  const shown = { page: 1, counted: null, floor: null };
  const daily: ActivitiesParams = {
    ...shown,
    view: "harian",
    day: from ?? day,
  };
  const weekly: ActivitiesParams = { ...shown, view: "mingguan", day };
  return (
    <nav className={styles.switch} aria-label="Tampilan jadwal">
      <Link
        href={activitiesAddress(daily, today)}
        className={styles.choice}
        aria-current={view === "harian" ? "true" : undefined}
        scroll={false}
      >
        Harian
      </Link>
      <Link
        href={activitiesAddress(weekly, today)}
        className={styles.choice}
        aria-current={view === "mingguan" ? "true" : undefined}
        scroll={false}
      >
        Mingguan
      </Link>
    </nav>
  );
}
