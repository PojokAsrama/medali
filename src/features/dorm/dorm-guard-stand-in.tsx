"use client";

import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";
import { dayWords } from "./activity-words";
import { standInGuardAction } from "./dorm-guard-actions";
import type { StandIn } from "./dorm-guards";

const START: FormState = { error: null, done: null };

function StandInRow({ standIn }: { standIn: StandIn }) {
  const [state, send, pending] = useSaveState(standInGuardAction, START);
  return (
    <li className={styles.countRow}>
      <span className={styles.countWho}>
        <b>{standIn.name}</b>
        <span className={shared.detail}>{dayWords(standIn.day)}</span>
      </span>
      <form onSubmit={(event) => sendForm(event, send)}>
        <input type="hidden" name="day" value={standIn.day} />
        <button type="submit" className={shared.quiet} disabled={pending}>
          Gantikan jaga
        </button>
        {state.error !== null && <FormMessage state={state} />}
      </form>
    </li>
  );
}

/** For a roommate of the Jaga of today or tomorrow: "Gantikan jaga". */
export function GuardStandIns({ standIns }: { standIns: StandIn[] }) {
  if (standIns.length === 0) return null;
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Jaga asrama teman sekamar</h2>
      <ul className={styles.countList}>
        {standIns.map((standIn) => (
          <StandInRow key={standIn.day} standIn={standIn} />
        ))}
      </ul>
    </section>
  );
}
