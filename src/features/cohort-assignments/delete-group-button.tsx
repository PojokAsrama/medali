"use client";

import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { deleteGroupAction } from "./actions";
import { changeForm } from "./change-form";
import type { ShownKey } from "./draft-change-input";
import { useChangeAnswer, useOneSave } from "./one-save";
import { MOVE_MEMBERS_FIRST } from "./refusals";

function deleteQuestion(name: string): string {
  return `Hapus ${name}? Pilihan pengasuhnya ikut terhapus.`;
}

/**
 * "Hapus" on the row of a group. It asks first. A group that still has
 * members cannot be deleted: the button is off, with a note saying why.
 */
export function DeleteGroupButton({
  shown,
  groupId,
  name,
  hasMembers,
}: {
  /** The draft the button is shown with. */
  shown: ShownKey;
  groupId: string;
  /** The name the group is shown by, for the question and a screen reader. */
  name: string;
  hasMembers: boolean;
}) {
  const [state, sendChange] = useChangeAnswer(deleteGroupAction);
  const { isSaving, save } = useOneSave();

  function remove() {
    if (!window.confirm(deleteQuestion(name))) return;
    save(() => sendChange(changeForm(shown, { groupId })));
  }

  return (
    <>
      <button
        type="button"
        className={shared.link}
        disabled={isSaving || hasMembers}
        onClick={remove}
        aria-label={`Hapus ${name}`}
      >
        Hapus
      </button>
      {hasMembers && (
        <small className={shared.detail}>{MOVE_MEMBERS_FIRST}</small>
      )}
      <FormMessage state={state} />
    </>
  );
}
