"use client";

import { useEffect, useRef, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { DialogBox } from "@/ui/dialog-box";
import { FormMessage } from "@/ui/form-message";
import styles from "./discipline-penalties.module.css";
import { openPenaltyCorrectionAction } from "./penalty-actions";
import type { CorrectablePenalty } from "./penalty-correction";
import { PenaltyCorrectionForm } from "./penalty-correction-form";
import { CORRECTION_FAILED, CORRECTION_LOADING } from "./penalty-words";

/** The penalty "Ubah" asked for: still asked, read, or not readable. */
type Asked = CorrectablePenalty | "asking" | "failed";

/**
 * "Ubah pelanggaran" in a box over the page, with the penalty read from
 * the server when it opens. "Tutup", Escape and a press outside the box
 * all close it, and so does a save. A refusal stays in the box to be
 * corrected.
 */
function PenaltyCorrectionDialog({
  penaltyId,
  onClose,
  onDone,
}: {
  penaltyId: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [asked, setAsked] = useState<Asked>("asking");

  useEffect(() => {
    let isLatest = true;
    function take(found: CorrectablePenalty | null) {
      if (isLatest) setAsked(found ?? "failed");
    }
    openPenaltyCorrectionAction(penaltyId).then(take, () => take(null));
    return () => {
      isLatest = false;
    };
  }, [penaltyId]);

  function done(message: string) {
    onDone(message);
    dialog.current?.close();
  }

  return (
    <DialogBox label="Ubah pelanggaran" onClose={onClose} dialogRef={dialog}>
      <h2 className={shared.heading}>Ubah pelanggaran</h2>
      {asked === "asking" && (
        <p className={styles.note}>{CORRECTION_LOADING}</p>
      )}
      {asked === "failed" && (
        <FormMessage state={{ error: CORRECTION_FAILED, done: null }} />
      )}
      {typeof asked === "object" && (
        <PenaltyCorrectionForm penalty={asked} onDone={done} />
      )}
    </DialogBox>
  );
}

/**
 * "Ubah" on a row of "Daftar pelanggaran": it opens the form that
 * corrects the penalty, and says beside it what a save did. The page is
 * read again on a save, so the row and "Rincian" show the new values.
 */
export function PenaltyCorrectionButton({ penaltyId }: { penaltyId: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  function openForm() {
    setDone(null);
    setOpen(true);
  }

  return (
    <>
      <button type="button" className={shared.link} onClick={openForm}>
        Ubah
      </button>
      {open && (
        <PenaltyCorrectionDialog
          penaltyId={penaltyId}
          onClose={() => setOpen(false)}
          onDone={setDone}
        />
      )}
      <FormMessage state={{ error: null, done }} />
    </>
  );
}
