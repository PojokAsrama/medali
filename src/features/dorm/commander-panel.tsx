import type { CampusMoment } from "@/academic-periods/campus-clock";
import type { CommanderDorm, FloorCommander } from "@/dorms/floor-commanders";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import { dayWords } from "./activity-words";
import { CommanderChange } from "./commander-change";
import { commanderWords, dormsOfCommanders } from "./commander-words";
import { DaySwitch } from "./day-switch";
import { FloorSwitchChange } from "./floor-switch-change";
import {
  type FloorSwitch,
  floorSwitchWords,
  isSwitchedOn,
} from "./floor-switch-words";

/**
 * "Komandan lantai": the day with the steps around it, and for Cipta
 * Bakti and Dana Rakca the commander room of each floor that day, one
 * row a floor. An account that may change them has "Ganti" on each floor
 * with rooms with residents of the dorms it may change, from today on.
 * An account that may turn floors on sees the switch of each floor too.
 */
export function CommanderPanel({
  day,
  floors,
  now,
  changeable,
  switches,
}: {
  day: string;
  floors: FloorCommander[];
  now: CampusMoment;
  /** The dorms whose commander rooms the account may change that day. */
  changeable: readonly CommanderDorm[];
  /** The switches of the floors; null for an account that may not turn them on. */
  switches: FloorSwitch[] | null;
}) {
  const isChangeable = day >= now.day;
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
            {ofDorm.map((floor) => {
              const state = switches?.find(
                (each) =>
                  each.dorm === dorm && each.floor === floor.floor.floor,
              );
              return (
                <li key={floor.floor.floor} className={styles.countRow}>
                  <span className={styles.countWho}>
                    {commanderWords(floor)}
                    {switches !== null && (
                      <span className={styles.quietLine}>
                        {floorSwitchWords(state, now.day)}
                      </span>
                    )}
                  </span>
                  {isChangeable &&
                    changeable.includes(dorm) &&
                    floor.rooms.length > 0 && (
                      <CommanderChange
                        // Made anew for each day, so it offers that day's rooms.
                        key={day}
                        commander={floor}
                        day={day}
                      />
                    )}
                  {switches !== null && (
                    <FloorSwitchChange
                      floor={floor.floor}
                      isOn={isSwitchedOn(state)}
                      today={now.day}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </section>
  );
}
