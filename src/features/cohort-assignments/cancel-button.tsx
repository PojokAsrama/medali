"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import { isToldAbove } from "./answer-place";
import { changeForm } from "./change-form";
import { cancelAction } from "./decree-actions";
import type { ShownKey } from "./draft-change-input";
import { cancelQuestion, cancelRegroupingQuestion } from "./fix-words";
import { useOneSave } from "./one-save";

/**
 * "Batalkan penetapan" on a fixed Tahapan, or "Batalkan perombakan" on a
 * fixed regrouping, for an account that may fix.
 * It asks first, and says where the students go back to.
 */
export function CancelButton({
  shown,
  emptiesRegrouping = false,
}: {
  shown: ShownKey;
  /** Whether a regrouping that is not fixed yet ticks its groups. */
  emptiesRegrouping?: boolean;
}) {
  const { isSaving, save, announce } = useOneSave();
  const [error, setError] = useState<string | null>(null);

  const isRegrouping = shown.round > 0;
  const question = isRegrouping
    ? cancelRegroupingQuestion(shown)
    : cancelQuestion(shown.stage, emptiesRegrouping);

  function cancel() {
    if (!window.confirm(question)) return;
    save(async () => {
      const after = await sentOr(
        () => cancelAction(changeForm(shown)),
        refusedSave,
      );
      if (isToldAbove("cancel", after)) {
        announce(after);
        return;
      }
      setError(after.error);
    });
  }

  return (
    <div>
      <button
        type="button"
        className={shared.quiet}
        disabled={isSaving}
        onClick={cancel}
      >
        {isRegrouping ? "Batalkan perombakan" : "Batalkan penetapan"}
      </button>
      <FormMessage state={{ error, done: null }} />
    </div>
  );
}
