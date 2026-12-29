"use client";

import { useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import type { FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import styles from "./leave.module.css";
import {
  checkReturnAction,
  validateReturnAction,
  verifyReturnAction,
} from "./leave-actions";
import { DECISION_NOTE_MAX_LENGTH } from "./leave-ids";
import type { DecidedStatus } from "./return-messages";
import {
  NO_NOTE_YET,
  type NoteInput,
  ReturnNoteField,
} from "./return-note-field";

/** Whose check of a report this is: BAM - BPHK's, BAM - KI's, or Pengelola Asrama's. */
export type ReturnCheck = "verify" | "check" | "validate";

const AGREE = {
  verify: { decision: "verify", label: "Verifikasi", status: "verified" },
  check: { decision: "approve", label: "Setujui", status: "verified" },
  validate: {
    decision: "validate",
    label: "Validasi kembali",
    status: "validated",
  },
} as const;

/** The server action of a check that is not Pengelola Asrama's. */
const BAM_ACTIONS = {
  verify: verifyReturnAction,
  check: checkReturnAction,
} as const;

/**
 * Catatan, then "Verifikasi", "Setujui" or "Validasi kembali", and "Tolak", on a
 * report of a return. Validating also asks for the Catatan of the return,
 * which "Tolak" does not need. What the server answered goes to `onAnswer`, with
 * what the report is since when the decision was kept.
 */
export function ReturnDecide({
  reportId,
  check,
  onAnswer,
}: {
  reportId: string;
  check: ReturnCheck;
  onAnswer: (state: FormState, status: DecidedStatus | null) => void;
}) {
  const [note, setNote] = useState("");
  const [returnNote, setReturnNote] = useState<NoteInput>(NO_NOTE_YET);
  const [pending, startSending] = useTransition();
  const agree = AGREE[check];

  function send(decision: string, status: DecidedStatus) {
    startSending(async () => {
      const state = await sentOr(
        () =>
          check === "validate"
            ? validateReturnAction(
                reportId,
                decision,
                note,
                returnNote.choice,
                returnNote.text,
              )
            : BAM_ACTIONS[check](reportId, decision, note),
        refusedSave,
      );
      onAnswer(state, state.done ? status : null);
    });
  }

  return (
    <div className={styles.decide}>
      <input
        className={shared.input}
        aria-label="Catatan keputusan"
        placeholder="Catatan (wajib bila ditolak)"
        maxLength={DECISION_NOTE_MAX_LENGTH}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {check === "validate" ? (
        <ReturnNoteField value={returnNote} onChange={setReturnNote} />
      ) : null}
      <button
        type="button"
        className={shared.button}
        disabled={pending}
        onClick={() => send(agree.decision, agree.status)}
      >
        {agree.label}
      </button>
      <button
        type="button"
        className={shared.quiet}
        disabled={pending}
        onClick={() => send("reject", "rejected")}
      >
        Tolak
      </button>
    </div>
  );
}
