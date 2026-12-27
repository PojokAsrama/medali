"use client";

import { type FormEvent, useRef, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import { clearViolationAction } from "./clearing-actions";
import {
  CLEARING_REASON_EXAMPLE,
  CLEARING_REASON_LABEL,
  clearQuestion,
} from "./clearing-words";
import { removalReasonFault } from "./removal-rules";
import { REMOVAL_REASON_MAX_LENGTH } from "./violation-ids";
import styles from "./violations.module.css";

/**
 * The form one violation is cleared with: Alasan, "Putihkan" and "Batal",
 * one column on a phone. "Putihkan" asks before it clears. A reason the
 * server would refuse is answered at once and sent nowhere. While it is
 * sent neither button can be pressed, so a second press sends nothing
 * more.
 */
export function ClearForm({
  violationId,
  name,
  day,
  onAnswer,
  onCancel,
}: {
  violationId: string;
  /** The name of the resident, which the question before clearing says. */
  name: string;
  day: string;
  onAnswer: (answer: FormState) => void;
  onCancel: () => void;
}) {
  const [sending, startSending] = useTransition();
  // Set at the press itself: `sending` is known only once the form is
  // drawn again, and a second press can come before that.
  const isOnItsWay = useRef(false);

  function submitted(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = text(new FormData(event.currentTarget), "reason");
    const fault = removalReasonFault(reason);
    if (fault !== null) return onAnswer({ error: fault, done: null });
    if (isOnItsWay.current) return;
    if (!window.confirm(clearQuestion(day, name))) return;
    isOnItsWay.current = true;
    startSending(async () => {
      try {
        onAnswer(
          await sentOr(
            () => clearViolationAction({ violationId, reason }),
            refusedSave,
          ),
        );
      } finally {
        isOnItsWay.current = false;
      }
    });
  }

  return (
    <form className={shared.form} onSubmit={submitted} noValidate>
      <label className={`${shared.field} ${styles.field} ${styles.full}`}>
        {CLEARING_REASON_LABEL}
        <textarea
          name="reason"
          rows={2}
          className={shared.input}
          placeholder={CLEARING_REASON_EXAMPLE}
          maxLength={REMOVAL_REASON_MAX_LENGTH}
        />
      </label>
      <div className={`${shared.actions} ${styles.full}`}>
        <button type="submit" className={shared.button} disabled={sending}>
          {sending ? "Memutihkan…" : "Putihkan"}
        </button>
        <button
          type="button"
          className={shared.quiet}
          disabled={sending}
          onClick={onCancel}
        >
          Batal
        </button>
      </div>
    </form>
  );
}
