"use client";

import { useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import { closeFollowUpAction } from "./follow-up-actions";

/**
 * "Sudah dilaksanakan" on a violation whose Binsik or TKS is open. It
 * asks first, as it cannot be undone. A refusal stays beside it; once
 * closed, the button leaves with the row's new mark.
 */
export function CloseFollowUpButton({
  violationId,
  question,
}: {
  violationId: string;
  question: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startSending] = useTransition();

  function press() {
    if (!window.confirm(question)) return;
    startSending(async () => {
      const after = await sentOr(
        () => closeFollowUpAction(violationId),
        refusedSave,
      );
      setError(after.error);
    });
  }

  return (
    <>
      <button
        type="button"
        className={shared.quiet}
        onClick={press}
        disabled={pending}
      >
        Sudah dilaksanakan
      </button>
      <FormMessage state={{ error, done: null }} />
    </>
  );
}
