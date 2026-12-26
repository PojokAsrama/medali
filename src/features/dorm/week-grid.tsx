import type { ReactNode } from "react";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import kinds from "./activity-categories.module.css";
import { ACTIVITY_CATEGORIES } from "./activity-ids";
import type { WeekDay, WeekLine } from "./activity-week";
import { CATEGORY_WORDS } from "./activity-words";
import { CategoryLabel } from "./category-label";

/** An activity in the colour of its Kategori, which it says to a screen reader too. */
function Entry({ line }: { line: WeekLine }) {
  return (
    <li className={`${kinds[line.category]} ${styles.weekEntry}`}>
      <span className={styles.weekEntryHour}>{line.startTime}</span> {line.name}
      <span className={shared.hidden}> ({CATEGORY_WORDS[line.category]})</span>
    </li>
  );
}

/** The Kategori of the week by their colours, in the order of the form. */
function Legend({ week }: { week: WeekDay[] }) {
  const held = new Set(
    week.flatMap((day) => day.lines.map((line) => line.category)),
  );
  return (
    <p className={styles.weekLegend}>
      {ACTIVITY_CATEGORIES.filter((category) => held.has(category)).map(
        (category) => (
          <CategoryLabel key={category} category={category} />
        ),
      )}
    </p>
  );
}

/**
 * Mingguan: Senin to Minggu side by side, and under each other on a
 * phone, today marked, each activity with its first hour and its name in
 * the colour of its Kategori. `opener` gives what opens a day in Harian.
 */
export function WeekGrid({
  week,
  today,
  opener,
}: {
  week: WeekDay[];
  today: string;
  opener: (day: WeekDay, words: string) => ReactNode;
}) {
  return (
    <>
      <div className={shared.tableWrap}>
        <ol className={styles.weekGrid}>
          {week.map((day) => (
            <li
              key={day.day}
              className={
                day.day === today
                  ? `${styles.weekColumn} ${styles.weekToday}`
                  : styles.weekColumn
              }
              aria-current={day.day === today ? "date" : undefined}
            >
              {opener(day, `${day.weekday} ${Number(day.day.slice(8))}`)}
              {day.day === today && (
                <span className={shared.detail}>Hari ini</span>
              )}
              {day.lines.length === 0 ? (
                <p className={shared.emptySection}>Tidak ada kegiatan.</p>
              ) : (
                <ul className={styles.weekEntries}>
                  {day.lines.map((line) => (
                    <Entry key={line.id} line={line} />
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>
      <Legend week={week} />
    </>
  );
}
