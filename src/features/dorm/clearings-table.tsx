"use client";

import { useRef, useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { FormMessage, type FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import { undoClearingAction } from "./clearing-actions";
import type { ShownClearing } from "./clearing-list";
import { NO_CLEARINGS, UNDO_CLEARING_QUESTION } from "./clearing-words";
import { isOwnRecord } from "./own-record";
import { punishmentText, shownHour } from "./violation-words";

const START: FormState = { error: null, done: null };

function UndoButton({
  id,
  onAnswer,
}: {
  id: string;
  onAnswer: (answer: FormState) => void;
}) {
  const [pending, startSending] = useTransition();
  // Set at the press itself: `pending` is known only once the button is
  // drawn again, and a second press can come before that.
  const isOnItsWay = useRef(false);

  function press() {
    if (isOnItsWay.current) return;
    if (!window.confirm(UNDO_CLEARING_QUESTION)) return;
    isOnItsWay.current = true;
    startSending(async () => {
      try {
        onAnswer(await sentOr(() => undoClearingAction(id), refusedSave));
      } finally {
        isOnItsWay.current = false;
      }
    });
  }

  return (
    <button
      type="button"
      className={shared.danger}
      onClick={press}
      disabled={pending}
    >
      Batalkan
    </button>
  );
}

/**
 * The rows of "Riwayat pemutihan": the student, the violation, Alasan,
 * who and when, and "Batalkan" for an account that `clears`, but not on
 * its own student's rows. An undone row leaves the list as the page is
 * drawn again; the answer stays above it. A table, and cards on a phone.
 */
export function ClearingsTable({
  rows,
  clears,
  ownStudentId,
}: {
  rows: ShownClearing[];
  /** Whether the account clears violations and undoes it. */
  clears: boolean;
  ownStudentId: string | null;
}) {
  const [answer, setAnswer] = useState<FormState>(START);
  if (rows.length === 0) {
    return (
      <>
        <FormMessage state={answer} />
        <p className={shared.empty}>{NO_CLEARINGS}</p>
      </>
    );
  }
  return (
    <>
      <FormMessage state={answer} />
      <div className={shared.tableWrap}>
        <table className={`${shared.table} ${shared.stacked}`}>
          <thead>
            <tr>
              <th>Mahasiswa</th>
              <th>Pelanggaran</th>
              <th>Alasan</th>
              <th>Oleh</th>
              {clears && (
                <th>
                  <span className={shared.hidden}>Tindakan</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={shared.rowHeading} data-title="Mahasiswa">
                  <b className={shared.typed}>{row.name}</b>
                  <small className={shared.detail}>{row.nim}</small>
                </td>
                <td data-title="Pelanggaran">
                  <span className={shared.typed}>
                    {shownDay(row.day)} · {row.reason}
                  </span>
                  <small className={`${shared.detail} ${shared.typed}`}>
                    {punishmentText(row.punishment, row.otherPunishment)}
                  </small>
                </td>
                <td data-title="Alasan">
                  <span className={shared.typed}>{row.clearingReason}</span>
                </td>
                <td data-title="Oleh">
                  <span className={shared.typed}>{row.clearedBy}</span>
                  <small className={shared.detail}>
                    {shownHour(row.clearedAt)}
                  </small>
                </td>
                {clears && (
                  <td className={shared.rowActions}>
                    {!isOwnRecord(ownStudentId, row.studentId) && (
                      <UndoButton id={row.id} onAnswer={setAnswer} />
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
