"use client";

import { useRef, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import { isToldAbove } from "./answer-place";
import { changeForm } from "./change-form";
import styles from "./cohort-assignments.module.css";
import { decreeStepAction } from "./decree-actions";
import {
  ASK_FOR_REASON,
  DECREE_NUMBER_MAX,
  type DecreeStep,
  REASON_MAX,
  wholeRegrouping,
} from "./decree-input";
import type { ShownKey } from "./draft-change-input";
import { type FixSize, fixRegroupingQuestion } from "./fix-words";
import { useOneSave } from "./one-save";

const START: FormState = { error: null, done: null };

/** What the two fields hold. */
export interface RegroupDecree {
  reason: string;
  decreeNumber: string;
}

/**
 * The fields and buttons of "4. Penetapan" for a regrouping: the reason
 * and the letter number. It has no day to fill in, for the students move
 * on the day it is fixed. The buttons work as in `FixingForm`.
 */
export function RegroupFixingForm({
  shown,
  start,
  size,
  isComplete,
  mayFix,
}: {
  /** The draft the form is shown with. */
  shown: ShownKey;
  /** What the draft holds. */
  start: RegroupDecree;
  size: FixSize;
  /** Whether nothing in the note of step 3 holds the draft back. */
  isComplete: boolean;
  mayFix: boolean;
}) {
  const { isSaving, save, announce } = useOneSave();
  const [fields, setFields] = useState(start);
  const [held, setHeld] = useState(start);
  const [answer, setAnswer] = useState(START);
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const numberField = useRef<HTMLInputElement>(null);
  const isOff = isSaving || !isComplete;
  const lastStep = mayFix ? "Tetapkan" : "Ajukan ke Kepala UPK";

  // Someone else saved other words meanwhile: the fields show those, or
  // "Simpan draf" from here would put the older ones back unseen.
  const holdsOther =
    held.reason !== start.reason || held.decreeNumber !== start.decreeNumber;
  if (holdsOther) {
    setHeld(start);
    setFields(start);
  }

  function take(step: DecreeStep) {
    const form = changeForm(shown, { step, ...fields });
    save(async () => {
      const after = await sentOr(() => decreeStepAction(form), refusedSave);
      if (isToldAbove(step, after)) {
        announce(after);
        return;
      }
      setAnswer(after);
    });
  }

  function fix() {
    const decree = wholeRegrouping(fields);
    if (!decree.ok) {
      setAnswer({ error: decree.error, done: null });
      const missing =
        decree.error === ASK_FOR_REASON ? reasonField : numberField;
      missing.current?.focus();
      return;
    }
    if (!window.confirm(fixRegroupingQuestion(size, shown.round))) return;
    take("fix");
  }

  return (
    <div className={shared.form}>
      <label className={shared.field}>
        Alasan perombakan
        <textarea
          ref={reasonField}
          className={shared.input}
          rows={3}
          value={fields.reason}
          maxLength={REASON_MAX}
          onChange={(event) =>
            setFields({ ...fields, reason: event.target.value })
          }
        />
      </label>
      <label className={shared.field}>
        Nomor surat keputusan
        <input
          ref={numberField}
          className={shared.input}
          value={fields.decreeNumber}
          maxLength={DECREE_NUMBER_MAX}
          placeholder="Misalnya KEP-12/PKN/2026"
          onChange={(event) =>
            setFields({ ...fields, decreeNumber: event.target.value })
          }
        />
      </label>
      <div className={shared.actions}>
        <button
          type="button"
          className={shared.quiet}
          disabled={isSaving}
          onClick={() => take("save")}
        >
          Simpan draf
        </button>
        <button
          type="button"
          className={shared.button}
          disabled={isOff}
          onClick={mayFix ? fix : () => take("submit")}
        >
          {lastStep}
        </button>
      </div>
      <p className={`${styles.hint} ${styles.whole}`}>
        {isComplete
          ? "Seluruh mahasiswa pindah pada hari perombakan ini ditetapkan."
          : `${lastStep} bisa ditekan setelah semua yang disebut pada catatan di langkah 3 diselesaikan.`}
      </p>
      <FormMessage state={answer} />
    </div>
  );
}
