import Link from "next/link";
import { daysAfter } from "@/academic-periods/days-after";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import styles from "./activities.module.css";
import { activitiesAddress } from "./activities-address";
import { DAYS_IN_WEEK, mondayOf, type WeekDay } from "./activity-week";
import { LookSwitch } from "./look-switch";
import { WeekGrid } from "./week-grid";

/** Mingguan for staff: the week with the steps around it. */
export function WeeklyPanel({
  day,
  from,
  week,
  today,
}: {
  /** A day of the week shown. */
  day: string;
  /** The day Mingguan was opened from, or null when it is `day`. */
  from: string | null;
  week: WeekDay[];
  today: string;
}) {
  const monday = mondayOf(day);
  const shown = { page: 1, counted: null, floor: null };
  const weekAddress = (days: number) =>
    activitiesAddress(
      {
        ...shown,
        view: "mingguan",
        day: daysAfter(day, days),
        from: from ?? day,
      },
      today,
    );
  return (
    <section className={shared.panel}>
      <div className={styles.head}>
        <div>
          <h2 className={`${shared.heading} ${styles.title}`}>
            Jadwal kegiatan
          </h2>
          <p className={styles.quietLine}>
            {shownDay(monday)} sampai{" "}
            {shownDay(daysAfter(monday, DAYS_IN_WEEK - 1))}
          </p>
        </div>
        <LookSwitch view="mingguan" day={day} from={from} today={today} />
        <div className={styles.daySwitch}>
          <Link
            href={weekAddress(-DAYS_IN_WEEK)}
            className={shared.quiet}
            aria-label="Pekan sebelumnya"
            scroll={false}
          >
            ‹
          </Link>
          <Link
            href={weekAddress(DAYS_IN_WEEK)}
            className={shared.quiet}
            aria-label="Pekan berikutnya"
            scroll={false}
          >
            ›
          </Link>
        </div>
      </div>
      <WeekGrid
        week={week}
        today={today}
        opener={(opened, words) => (
          <Link
            href={activitiesAddress(
              { ...shown, view: "harian", day: opened.day },
              today,
            )}
            className={styles.weekOpen}
          >
            {words}
          </Link>
        )}
      />
    </section>
  );
}
