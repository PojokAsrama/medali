"use client";

import type { FormEvent } from "react";
import styles from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { useSaveState } from "@/ui/use-save-state";
import { removeAccountAction } from "./actions";
import { removalQuestion } from "./removal-words";

const START: FormState = { error: null, done: null };

interface RemoveAccountButtonProps {
  accountId: string;
  name: string;
  roles: string;
  /**
   * Whether the account is the mentor of a "Kelompok lama" whose lists are
   * not complete: the question then warns of it.
   */
  isBehind: boolean;
}

export function RemoveAccountButton({
  accountId,
  name,
  roles,
  isBehind,
}: RemoveAccountButtonProps) {
  const [state, action, pending] = useSaveState(removeAccountAction, START);

  function confirmFirst(event: FormEvent<HTMLFormElement>) {
    const sure = window.confirm(removalQuestion(name, roles, isBehind));
    if (!sure) event.preventDefault();
  }

  return (
    <form action={action} onSubmit={confirmFirst} className={styles.inline}>
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="name" value={name} />
      <button type="submit" className={styles.danger} disabled={pending}>
        Hapus
      </button>
      <FormMessage state={state} />
    </form>
  );
}
