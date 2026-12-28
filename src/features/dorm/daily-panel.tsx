import type { ReactNode } from "react";
import type { CampusMoment } from "@/academic-periods/campus-clock";
import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import type { ResidentGroup } from "./activity-audience";
import { heldOn } from "./activity-days";
import type { ActivityRow } from "./activity-row";
import { lineOf } from "./activity-week";
import { dayWords } from "./activity-words";
import type { DayAttendance } from "./announced-attendance";
import { DailyTable } from "./daily-table";
import { DaySwitch } from "./day-switch";
import { LookSwitch } from "./look-switch";
import { NowAndNext } from "./now-and-next";

/**
 * Jadwal harian: the day with the steps around it, today what goes on
 * now and comes next, and its activities.
 */
export function DailyPanel({
  day,
  activities,
  groups,
  attendance,
  now,
  actionsOf,
  eraseOf,
  leaveQuestion,
}: {
  day: string;
  activities: ActivityRow[];
  groups: ResidentGroup[];
  /** The announced counts of the day, or null for an account without the right. */
  attendance: DayAttendance | null;
  now: CampusMoment;
  actionsOf: ((activity: ActivityRow) => ReactNode) | null;
  /** What Rincian offers to remove an activity with its history, or null. */
  eraseOf: ((activity: ActivityRow) => ReactNode) | null;
  /** What is asked before another day opens, or null to ask nothing. */
  leaveQuestion: string | null;
}) {
  return (
    <section className={shared.panel}>
      <div className={styles.head}>
        <div>
          <h2 className={`${shared.heading} ${styles.title}`}>
            Jadwal kegiatan
          </h2>
          <p className={styles.quietLine}>{dayWords(day)}</p>
        </div>
        <LookSwitch view="harian" day={day} from={null} today={now.day} />
        <DaySwitch
          view="harian"
          day={day}
          today={now.day}
          leaveQuestion={leaveQuestion}
        />
      </div>
      <NowAndNext
        lines={activities.map((row) => lineOf(heldOn(row, day)))}
        day={day}
        now={now}
      />
      {activities.length === 0 ? (
        <p className={shared.empty}>Tidak ada kegiatan pada tanggal ini.</p>
      ) : (
        <DailyTable
          activities={activities}
          day={day}
          now={now}
          groups={groups}
          attendance={attendance}
          actionsOf={actionsOf}
          eraseOf={eraseOf}
        />
      )}
    </section>
  );
}
