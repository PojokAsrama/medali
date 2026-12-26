import Link from "next/link";
import styles from "./activities.module.css";
import {
  type ActivitiesParams,
  type ActivityView,
  activitiesAddress,
  VIEW_WORDS,
} from "./activities-address";

/**
 * The switch between Jadwal harian, Kegiatan rutin, Kegiatan non rutin
 * and, for those who may see it, Komandan lantai. Mingguan is a look of
 * Jadwal harian, with a switch of its own there.
 */
export function ViewSwitch({
  params,
  views,
  today,
}: {
  params: ActivitiesParams;
  views: readonly ActivityView[];
  today: string;
}) {
  const open = params.view === "mingguan" ? "harian" : params.view;
  return (
    <nav className={styles.switch} aria-label="Daftar kegiatan">
      {views
        .filter((view) => view !== "mingguan")
        .map((view) => (
          <Link
            key={view}
            href={activitiesAddress(
              { ...params, day: params.from ?? params.day, view, page: 1 },
              today,
            )}
            className={styles.choice}
            aria-current={view === open ? "true" : undefined}
          >
            {VIEW_WORDS[view]}
          </Link>
        ))}
    </nav>
  );
}
