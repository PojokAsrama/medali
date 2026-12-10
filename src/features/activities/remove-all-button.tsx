"use client";

import type { FormEvent } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";

const START: FormState = { error: null, done: null };

/**
 * A press that removes every file of a kind that may go, such as "Hapus
 * semua foto tervalidasi (n)". It asks first with `question`, and is off
 * while nothing may go; what the last press answered stays beside it.
 */
export function RemoveAllButton({
  words,
  question,
  files,
  remove,
}: {
  words: string;
  question: string;
  /** How many files may go now. */
  files: number;
  remove: (before: FormState) => Promise<FormState>;
}) {
  const [state, send, pending] = useSaveState(remove, START);

  function confirmFirst(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(question)) event.preventDefault();
  }

  return (
    <form action={send} onSubmit={confirmFirst} className={styles.removeAll}>
      <button
        type="submit"
        className={shared.danger}
        disabled={files === 0 || pending}
      >
        {words}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
