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
 * and, for those who may see it, Komandan lantai.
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
  return (
    <nav className={styles.switch} aria-label="Daftar kegiatan">
      {views.map((view) => (
        <Link
          key={view}
          href={activitiesAddress({ ...params, view, page: 1 }, today)}
          className={styles.choice}
          aria-current={view === params.view ? "true" : undefined}
        >
          {VIEW_WORDS[view]}
        </Link>
      ))}
    </nav>
  );
}
