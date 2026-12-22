"use client";

import { weekdayOf } from "@/academic-periods/weekdays";
import shared from "@/ui/data-screen.module.css";
import styles from "./counselling.module.css";
import type { DutyChoice } from "./duty-view";
import { ANY_COUNSELLOR, NO_COUNSELLOR_ON_DAY } from "./duty-words";

/** The Konselor on duty on the weekday of a day, in their order. */
export function onDutyOn(
  counsellors: readonly DutyChoice[],
  day: string,
): DutyChoice[] {
  const weekday = weekdayOf(day);
  return counsellors.filter((each) =>
    each.days.some((duty) => duty === weekday),
  );
}

/**
 * The Konselor still picked once the day changes: the same one while on
 * duty on the new day, otherwise "Siapa saja yang tersedia", as empty.
 */
export function pickOnDay(
  counsellors: readonly DutyChoice[],
  day: string,
  chosen: string,
): string {
  if (day === "") return "";
  return onDutyOn(counsellors, day).some((each) => each.id === chosen)
    ? chosen
    : "";
}

/**
 * "Konselor" of "Daftar konseling sukarela": "Siapa saja yang tersedia"
 * first, then the Konselor on duty on the day picked. With none on duty
 * that day, only the first, with a line that says so.
 */
export function CounsellorField({
  counsellors,
  day,
  chosen,
  onChoose,
}: {
  counsellors: readonly DutyChoice[];
  /** "Tanggal yang diinginkan" as it stands; empty while not picked. */
  day: string;
  /** The id picked; empty for "Siapa saja yang tersedia". */
  chosen: string;
  onChoose: (id: string) => void;
}) {
  const offered = day === "" ? [] : onDutyOn(counsellors, day);
  return (
    <label className={`${shared.field} ${styles.full}`}>
      Konselor
      <select
        name="counsellor"
        className={shared.input}
        value={chosen}
        onChange={(event) => onChoose(event.target.value)}
      >
        <option value="">{ANY_COUNSELLOR}</option>
        {offered.map((each) => (
          <option key={each.id} value={each.id}>
            {each.name}
          </option>
        ))}
      </select>
      {day !== "" && offered.length === 0 && (
        <span className={styles.sub}>{NO_COUNSELLOR_ON_DAY}</span>
      )}
    </label>
  );
}
