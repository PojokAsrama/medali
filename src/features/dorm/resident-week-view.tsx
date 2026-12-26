"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import type { WeekDay } from "./resident-week";

/** The date in its month of a day, such as 21 for 2026-12-21. */
function dateOf(day: string): number {
  return Number(day.slice(8));
}

/**
 * "Jadwal harian" for a resident: a button for each day from Senin to
 * Minggu of this week, today chosen first, and the activities of the
 * chosen day under it, each with its hours, its name and a note.
 */
export function ResidentWeekView({
  week,
  today,
}: {
  week: WeekDay[];
  today: string;
}) {
  const [chosen, choose] = useState(today);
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
          <ul className={styles.weekList}>
            {day.lines.map((line) => (
              <li key={line.id} className={styles.weekLine}>
                <span className={styles.weekHours}>{line.hours}</span>
                <span>
                  {line.name}
                  <span className={shared.detail}>{line.note}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
