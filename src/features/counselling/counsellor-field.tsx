"use client";

import shared from "@/ui/data-screen.module.css";
import styles from "./counselling.module.css";
import { weekdayNumberOf } from "./duty-days";
import type { DutyChoice } from "./duty-view";
import { ANY_COUNSELLOR, NO_COUNSELLOR_ON_DAY } from "./duty-words";

/** The Konselor on duty on the weekday of a day, in their order. */
export function onDutyOn(
  counsellors: readonly DutyChoice[],
  day: string,
): DutyChoice[] {
  const weekday = weekdayNumberOf(day);
  return counsellors.filter((each) =>
    each.days.some((duty) => duty === weekday),
  );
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
      {offered.length === 0 && (
        <span className={styles.sub}>{NO_COUNSELLOR_ON_DAY}</span>
      )}
    </label>
  );
}
