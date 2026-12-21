"use client";

import { unstable_rethrow } from "next/navigation";
import { type FormEvent, useRef, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { removalReasonFault } from "./removal-rules";
import { REMOVAL_REASON_LABEL } from "./removal-words";
import { cancelViolationUploadAction } from "./violation-file-actions";
import { REMOVAL_REASON_MAX_LENGTH } from "./violation-ids";
import styles from "./violations.module.css";

/** Said when the cancel did not reach the server, or no answer came back. */
export const CANCEL_NOT_SENT =
  "Unggahan belum dibatalkan karena tidak terkirim. Periksa koneksi internet, lalu coba lagi.";

/** Asked before an upload is cancelled. */
export function cancelUploadQuestion(fileName: string): string {
  return `Batalkan semua baris dari berkas ${fileName}? Pelanggaran yang sudah diumumkan dihapus seperti Hapus (salah input), yang belum diumumkan dibatalkan. Pembatalan tidak dapat diurungkan.`;
}

/**
 * The form an upload is cancelled with: Alasan, "Batalkan unggahan" and
 * "Tutup", one column on a phone. It asks before it cancels. A reason the
 * server would refuse is answered at once and sent nowhere. While it is
 * sent neither button can be pressed, so a second press sends nothing
 * more.
 */
export function CancelUploadForm({
  uploadId,
  fileName,
  onAnswer,
  onClose,
}: {
  uploadId: string;
  fileName: string;
  onAnswer: (answer: FormState) => void;
  onClose: () => void;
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
    if (!window.confirm(cancelUploadQuestion(fileName))) return;
    isOnItsWay.current = true;
    startSending(async () => {
      try {
        onAnswer(await cancelViolationUploadAction({ uploadId, reason }));
      } catch (error) {
        unstable_rethrow(error);
        onAnswer({ error: CANCEL_NOT_SENT, done: null });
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
          placeholder="Misalnya: berkas minggu yang salah"
          maxLength={REMOVAL_REASON_MAX_LENGTH}
        />
      </label>
      <div className={`${shared.actions} ${styles.full}`}>
        <button type="submit" className={shared.danger} disabled={sending}>
          {sending ? "Membatalkan…" : "Batalkan unggahan"}
        </button>
        <button
          type="button"
          className={shared.quiet}
          disabled={sending}
          onClick={onClose}
        >
          Tutup
        </button>
      </div>
    </form>
  );
}
