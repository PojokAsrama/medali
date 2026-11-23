"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { DialogBox } from "@/ui/dialog-box";
import { FormMessage } from "@/ui/form-message";
import { addGroupAction } from "./actions";
import { changeForm } from "./change-form";
import styles from "./cohort-assignments.module.css";
import type { DraftKey } from "./draft-change-input";
import type { GroupPlace } from "./group-places";
import { useChangeAnswer, useOneSave } from "./one-save";

/**
 * "Tambah kelompok" in a box over the page: the program studi and jalur
 * of the new group, and its name, filled in with the code its next group
 * gets until it is changed. A save closes the box; a refusal stays in it.
 */
export function AddGroupButton({
  shown,
  places,
}: {
  /** The draft the button is shown with. */
  shown: DraftKey;
  /** Each program studi and jalur of the draft. */
  places: GroupPlace[];
}) {
  const [state, sendChange] = useChangeAnswer(addGroupAction);
  const { isSaving, save } = useOneSave();
  const [isOpen, setOpen] = useState(false);
  const [placeAt, setPlaceAt] = useState(0);
  const [name, setName] = useState("");
  /** Whether a save was sent since the box opened, so an older refusal is not shown. */
  const [isSent, setSent] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const place = places[placeAt];

  useEffect(() => {
    if (state.done !== null) dialog.current?.close();
  }, [state]);

  function open() {
    setPlaceAt(0);
    setName(places[0]?.nextName ?? "");
    setSent(false);
    setOpen(true);
  }

  function choosePlace(at: number) {
    setPlaceAt(at);
    setName(places[at]?.nextName ?? "");
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!place) return;
    const fields = {
      studyProgramId: String(place.studyProgramId),
      entryPath: place.entryPath,
      name,
    };
    setSent(true);
    save(() => sendChange(changeForm(shown, fields)));
  }

  if (places.length === 0) return null;
  return (
    <div>
      <button
        type="button"
        className={shared.quiet}
        disabled={isSaving}
        onClick={open}
      >
        Tambah kelompok
      </button>
      <FormMessage state={{ error: null, done: state.done }} />
      {isOpen && (
        <DialogBox
          label="Tambah kelompok"
          onClose={() => setOpen(false)}
          dialogRef={dialog}
        >
          <h2 className={shared.heading}>Tambah kelompok</h2>
          <form onSubmit={send} className={shared.form}>
            <label className={`${shared.field} ${styles.whole}`}>
              Program studi dan jalur
              <select
                className={`${shared.input} ${styles.fit}`}
                value={placeAt}
                onChange={(event) => choosePlace(Number(event.target.value))}
              >
                {places.map((one, at) => (
                  <option key={one.nextName} value={at}>
                    {one.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={`${shared.field} ${styles.whole}`}>
              Nama kelompok
              <input
                className={shared.input}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <div className={shared.actions}>
              <button
                type="submit"
                className={shared.button}
                disabled={isSaving}
              >
                Simpan
              </button>
            </div>
            {isSent && (
              <FormMessage state={{ error: state.error, done: null }} />
            )}
          </form>
        </DialogBox>
      )}
    </div>
  );
}
