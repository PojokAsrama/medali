import type { CampusMoment } from "@/academic-periods/campus-clock";
import type { FloorCommander } from "@/dorms/floor-commanders";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import { dayWords } from "./activity-words";
import { commanderWords, dormsOfCommanders } from "./commander-words";
import { DaySwitch } from "./day-switch";

/**
 * "Komandan lantai": the day with the steps around it, and for Cipta
 * Bakti and Dana Rakca the commander room of each floor that day, one
 * row a floor.
 */
export function CommanderPanel({
  day,
  floors,
  now,
}: {
  day: string;
  floors: FloorCommander[];
  now: CampusMoment;
}) {
  return (
    <section className={shared.panel}>
      <div className={styles.head}>
        <div>
          <h2 className={`${shared.heading} ${styles.title}`}>
            Komandan lantai
          </h2>
          <p className={styles.quietLine}>{dayWords(day)}</p>
        </div>
        <DaySwitch
          view="komandan"
          day={day}
          today={now.day}
          leaveQuestion={null}
        />
      </div>
      {dormsOfCommanders(floors).map(({ dorm, name, floors: ofDorm }) => (
        <section key={dorm} className={styles.part}>
          <h3 className={shared.sectionHeading}>{name}</h3>
          <ul className={styles.countList}>
            {ofDorm.map((floor) => (
              <li key={floor.floor.floor} className={styles.countRow}>
                <span className={styles.countWho}>{commanderWords(floor)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
