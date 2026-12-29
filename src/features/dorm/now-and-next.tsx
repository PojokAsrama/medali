import type { CampusMoment } from "@/academic-periods/campus-clock";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import { nowAndNextOf } from "./activity-day-parts";
import type { WeekLine } from "./activity-week";
import { hoursWords, placeWords } from "./activity-words";
import { CategoryLabel } from "./category-label";
import { timeWords } from "./day-change";

function Box({ title, lines }: { title: string; lines: WeekLine[] }) {
  if (lines.length === 0) return null;
  return (
    <section className={styles.card}>
      <h3 className={styles.cardName}>{title}</h3>
      <ul className={styles.nowList}>
        {lines.map((line) => (
          <li key={line.id}>
            <b>{line.name}</b> <CategoryLabel category={line.category} />
            <span className={shared.detail}>
              {timeWords(hoursWords(line.startTime, line.endTime), line.parts)}{" "}
              · {placeWords(line.location)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * "Sedang berlangsung" and "Berikutnya" above the activities of today,
 * as they are when the page is opened. A box with nothing in it is left
 * out, and so are both on another day.
 */
export function NowAndNext({
  lines,
  day,
  now,
}: {
  lines: WeekLine[];
  day: string;
  now: CampusMoment;
}) {
  const { running, next } = nowAndNextOf(lines, day, now);
  if (running.length === 0 && next.length === 0) return null;
  return (
    <div className={styles.nowBoxes}>
      <Box title="Sedang berlangsung" lines={running} />
      <Box title="Berikutnya" lines={next} />
    </div>
  );
}
