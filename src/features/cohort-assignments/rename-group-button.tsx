"use client";

import { type FormEvent, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { DialogBox } from "@/ui/dialog-box";
import { FormMessage } from "@/ui/form-message";
import { renameGroupAction } from "./actions";
import { changeForm } from "./change-form";
import styles from "./cohort-assignments.module.css";
import { useDialogSave } from "./dialog-save";
import type { DraftKey } from "./draft-change-input";

/**
 * "Ubah nama" on the row of a group, in a box over the page with the name
 * the group is shown by now. A save closes the box; a refusal stays in it.
 */
export function RenameGroupButton({
  shown,
  groupId,
  name,
}: {
  /** The draft the button is shown with. */
  shown: DraftKey;
  groupId: string;
  /** The name the group is shown by now. */
  name: string;
}) {
  const box = useDialogSave(renameGroupAction);
  const [typed, setTyped] = useState(name);

  function open() {
    setTyped(name);
    box.open();
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    box.send(changeForm(shown, { groupId, name: typed }));
  }

  return (
    <>
      <button
        type="button"
        className={shared.link}
        disabled={box.isSaving}
        onClick={open}
        aria-label={`Ubah nama ${name}`}
      >
        Ubah nama
      </button>
      <FormMessage state={{ error: null, done: box.state.done }} />
      {box.isOpen && (
        <DialogBox
          label={`Ubah nama ${name}`}
          onClose={box.closed}
          dialogRef={box.dialog}
        >
          <h2 className={shared.heading}>Ubah nama kelompok</h2>
          <form onSubmit={send} className={shared.form}>
            <label className={`${shared.field} ${styles.whole}`}>
              Nama kelompok
              <input
                className={shared.input}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
              />
            </label>
            <div className={shared.actions}>
              <button
                type="submit"
                className={shared.button}
                disabled={box.isSaving}
              >
                Simpan
              </button>
            </div>
            {box.isSent && (
              <FormMessage state={{ error: box.state.error, done: null }} />
            )}
          </form>
        </DialogBox>
      )}
    </>
  );
}
