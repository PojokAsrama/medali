"use client";

import shared from "@/ui/data-screen.module.css";
import styles from "./activities.module.css";
import { dayWords } from "./activity-words";
import {
  appointGuardAction,
  searchGuardCandidatesAction,
} from "./dorm-guard-actions";
import { GuardPicker } from "./dorm-guard-picker";
import type { GuardPerson } from "./dorm-guards";

/**
 * "Jaga asrama" on "Komandan lantai": the Jaga of the date shown, with
 * "Tunjuk" for today or a later date.
 */
export function DormGuardCard({
  day,
  today,
  guard,
}: {
  day: string;
  today: string;
  guard: GuardPerson | null;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Jaga asrama</h2>
      <p className={styles.quietLine}>{dayWords(day)}</p>
      {guard === null ? (
        <p className={shared.empty}>Belum ada Jaga pada tanggal ini.</p>
      ) : (
        <p className={styles.countWho}>
          <b>{guard.name}</b>
          <span className={shared.detail}>{guard.nim}</span>
        </p>
      )}
      {day >= today && (
        <GuardPicker
          key={day}
          day={day}
          search={searchGuardCandidatesAction}
          save={appointGuardAction}
        />
      )}
    </section>
  );
}
