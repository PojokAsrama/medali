"use client";

import { useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { sentOr } from "@/ui/save-not-sent";
import { closeCaseAction, reopenCaseAction } from "./case-actions";
import type { CaseStatus } from "./case-ids";
import { closeQuestion, reopenQuestion } from "./case-words";
import type { CaseOutcome } from "./change-case";
import { refusedOutcome } from "./not-sent";

/** Told what a press did, and null as a new press is sent. */
export type SayCase = (outcome: CaseOutcome | null) => void;

/** What the button of a row does, by the status the row shows. */
const PRESSES = {
  open: { words: "Tutup sesi", question: closeQuestion, send: closeCaseAction },
  closed: {
    words: "Buka kembali",
    question: reopenQuestion,
    send: reopenCaseAction,
  },
};

/** "Tutup sesi" of an Open row, "Buka kembali" of a Closed one, asked first. */
export function CaseButton({
  student,
  onSaid,
}: {
  student: { studentId: string; name: string; status: CaseStatus };
  onSaid: SayCase;
}) {
  const [pending, startSending] = useTransition();
  const { words, question, send } = PRESSES[student.status];

  function press() {
    if (!window.confirm(question(student.name))) return;
    onSaid(null);
    startSending(async () => {
      onSaid(await sentOr(() => send(student.studentId), refusedOutcome));
    });
  }

  return (
    <button
      type="button"
      className={shared.quiet}
      disabled={pending}
      onClick={press}
    >
      {words}
    </button>
  );
}
