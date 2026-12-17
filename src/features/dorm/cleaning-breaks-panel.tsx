"use client";

import { type FormEvent, startTransition, useRef, useState } from "react";
import { DORM_NAMES, type DormId } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { useSaveState } from "@/ui/use-save-state";
import { ChangeButton } from "./change-button";
import styles from "./cleaning.module.css";
import {
  endCleaningBreakAction,
  setCleaningBreakAction,
} from "./cleaning-break-actions";
import { breakDaysWords } from "./cleaning-break-input";
import type { KeptBreak } from "./cleaning-breaks";
import { BREAK_REASON_MAX_LETTERS } from "./cleaning-ids";

const START: FormState = { error: null, done: null };

/** The form "Liburkan": a dorm, the first and last day, and why. */
function BreakForm({
  dorms,
  today,
}: {
  dorms: readonly DormId[];
  today: string;
}) {
  const fields = useRef<HTMLFormElement>(null);

  async function add(before: FormState, form: FormData): Promise<FormState> {
    const after = await setCleaningBreakAction(before, form);
    if (after.done) fields.current?.reset();
    return after;
  }

  const [state, save, pending] = useSaveState(add, START);

  // Sent from here, not by the browser: the browser empties a sent form,
  // and refused days or a refused reason must stay to be corrected.
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => save(form));
  }

  return (
    <form ref={fields} onSubmit={send} className={shared.form} noValidate>
      <label className={shared.field}>
        Asrama
        <select name="dorm" className={shared.input}>
          {dorms.map((dorm) => (
            <option key={dorm} value={dorm}>
              {DORM_NAMES[dorm]}
            </option>
          ))}
        </select>
      </label>
      <label className={shared.field}>
        Mulai libur
        <input
          name="startsOn"
          type="date"
          className={shared.input}
          defaultValue={today}
          min={today}
        />
      </label>
      <label className={shared.field}>
        Sampai dengan
        <input
          name="endsOn"
          type="date"
          className={shared.input}
          defaultValue={today}
          min={today}
        />
      </label>
      <label className={shared.field}>
        Alasan
        <input
          name="reason"
          className={shared.input}
          placeholder="Misalnya Libur Natal"
          maxLength={BREAK_REASON_MAX_LETTERS}
        />
      </label>
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Liburkan
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

function BreakItem({
  kept,
  onDone,
}: {
  kept: KeptBreak;
  onDone: (text: string) => void;
}) {
  return (
    <li className={styles.place}>
      <span>
        <b>{DORM_NAMES[kept.dorm]}</b>: {kept.reason}
        <small className={shared.detail}>{breakDaysWords(kept)}</small>
      </span>
      <div className={styles.placeActions}>
        <ChangeButton
          send={() => endCleaningBreakAction(kept.id)}
          question={`Akhiri libur ${DORM_NAMES[kept.dorm]} (${kept.reason})? Hari libur yang sudah lewat tetap tercatat libur.`}
          look={shared.danger}
          onDone={onDone}
        >
          Akhiri libur
        </ChangeButton>
      </div>
    </li>
  );
}

/**
 * "Libur pembersihan" for those who manage the cleaning: the breaks of the
 * dorms shown that run or are to come, each with "Akhiri libur", and the
 * form that turns cleaning off in a dorm for some days.
 */
export function CleaningBreaksPanel({
  breaks,
  dorms,
  today,
}: {
  breaks: KeptBreak[];
  dorms: readonly DormId[];
  today: string;
}) {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Libur pembersihan</h2>
      <p className={styles.sub}>
        Pada hari libur tidak ada tugas, bukti maupun penilaian di asrama itu.
        Libur dapat mulai hari ini juga. Bukti dan penilaian yang sudah masuk
        tidak dihapus.
      </p>
      {breaks.length === 0 ? (
        <p className={shared.emptySection}>Belum ada libur.</p>
      ) : (
        <ul className={styles.places}>
          {breaks.map((kept) => (
            <BreakItem key={kept.id} kept={kept} onDone={setSaid} />
          ))}
        </ul>
      )}
      {said && (
        <p className={shared.done} role="status">
          {said}
        </p>
      )}
      <BreakForm
        // Made anew for the dorms picked above.
        key={dorms.join()}
        dorms={dorms}
        today={today}
      />
    </section>
  );
}
