"use client";

import { unstable_rethrow } from "next/navigation";
import { type FormEvent, useRef, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { removeViolationAction } from "./removal-actions";
import { removalReasonFault } from "./removal-rules";
import {
  REMOVAL_REASON_EXAMPLE,
  REMOVAL_REASON_LABEL,
  removeQuestion,
} from "./removal-words";
import { REMOVAL_REASON_MAX_LENGTH } from "./violation-ids";
import styles from "./violations.module.css";

/** Said when the removal did not reach the server, or no answer came back. */
export const REMOVE_NOT_SENT =
  "Pelanggaran belum dihapus karena tidak terkirim. Periksa koneksi internet, lalu coba lagi.";

/**
 * The form one violation is removed with: Alasan, "Hapus" and "Batal",
 * one column on a phone. "Hapus" asks before it removes. A reason the
 * server would refuse is answered at once and sent nowhere. While it is
 * sent neither button can be pressed, so a second press sends nothing
 * more.
 */
export function RemoveForm({
  violationId,
  name,
  day,
  onAnswer,
  onCancel,
}: {
  violationId: string;
  /** The name of the resident, which the question before removing says. */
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
    if (!window.confirm(removeQuestion(day, name))) return;
    isOnItsWay.current = true;
    startSending(async () => {
      try {
        onAnswer(await removeViolationAction({ violationId, reason }));
      } catch (error) {
        unstable_rethrow(error);
        onAnswer({ error: REMOVE_NOT_SENT, done: null });
      } finally {
        isOnItsWay.current = false;
      }
    });
  }

  return (
    <form className={shared.form} onSubmit={submitted} noValidate>
      <label className={`${shared.field} ${styles.field} ${styles.full}`}>
        {REMOVAL_REASON_LABEL}
        <textarea
          name="reason"
          rows={2}
          className={shared.input}
          placeholder={REMOVAL_REASON_EXAMPLE}
          maxLength={REMOVAL_REASON_MAX_LENGTH}
        />
      </label>
      <div className={`${shared.actions} ${styles.full}`}>
        <button type="submit" className={shared.danger} disabled={sending}>
          {sending ? "Menghapus…" : "Hapus"}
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
