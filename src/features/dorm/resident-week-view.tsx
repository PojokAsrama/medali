"use client";

import { Fragment, useState } from "react";
import type { CampusMoment } from "@/academic-periods/campus-clock";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import { StateBadge } from "./activity-badges";
import { dayPartsOf } from "./activity-day-parts";
import { type ActivityState, activityState } from "./activity-state";
import type { WeekDay, WeekLine } from "./activity-week";
import { hoursWords } from "./activity-words";
import { CategoryLabel } from "./category-label";
import { NowAndNext } from "./now-and-next";
import { stateLook } from "./state-look";

/** The date in its month of a day, such as 21 for 2026-12-21. */
function dateOf(day: string): number {
  return Number(day.slice(8));
}

/** One activity: its hours, its name, its Kategori and a note, and how far it is. */
function ResidentLine({
  line,
  state,
}: {
  line: WeekLine;
  state: ActivityState;
}) {
  return (
    <li className={`${styles.weekLine} ${stateLook(state)}`}>
      <span className={styles.weekHours}>
        {hoursWords(line.startTime, line.endTime)}
      </span>
      <span>
        <b>{line.name}</b> <CategoryLabel category={line.category} />
        <StateBadge state={state} />
        <span className={shared.detail}>{line.note}</span>
      </span>
    </li>
  );
}

/** The activities of a day under Pagi, Siang, and Sore dan malam. */
function ResidentDay({ day, now }: { day: WeekDay; now: CampusMoment }) {
  return dayPartsOf(day.lines, (line) => line.startTime).map((part) => (
    <Fragment key={part.title}>
      <h3 className={styles.partName}>{part.title}</h3>
      <ul className={styles.weekList}>
        {part.items.map((line) => (
          <ResidentLine
            key={line.id}
            line={line}
            state={activityState({ ...line, day: day.day }, now)}
          />
        ))}
      </ul>
    </Fragment>
  ));
}

/**
 * "Jadwal harian" for a resident: a button for each day from Senin to
 * Minggu of this week, today chosen first, and the activities of the
 * chosen day under it, by the part of the day.
 */
export function ResidentWeekView({
  week,
  now,
}: {
  week: WeekDay[];
  /** The moment on campus the states are told at. */
  now: CampusMoment;
}) {
  const [chosen, choose] = useState(now.day);
  const day = week.find((one) => one.day === chosen) ?? week[0];
  return (
    <section className={styles.part}>
      <h2 className={shared.heading}>Jadwal harian</h2>
      <fieldset className={styles.weekDays}>
        <legend className={shared.hidden}>Hari</legend>
        {week.map((one) => (
          <button
            key={one.day}
            type="button"
            className={
              one.day === chosen
                ? `${styles.weekDay} ${styles.weekDayOn}`
                : styles.weekDay
            }
            aria-pressed={one.day === chosen}
            onClick={() => choose(one.day)}
          >
            {one.weekday} {dateOf(one.day)}
          </button>
        ))}
      </fieldset>
      <div className={shared.panel}>
        {day === undefined || day.lines.length === 0 ? (
          <p className={shared.empty}>Tidak ada kegiatan pada hari ini.</p>
        ) : (
          <>
            <NowAndNext lines={day.lines} day={day.day} now={now} />
            <ResidentDay day={day} now={now} />
          </>
        )}
      </div>
    </section>
  );
}
