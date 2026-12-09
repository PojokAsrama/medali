"use client";

import { type FormEvent, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { DialogBox } from "@/ui/dialog-box";
import { FormMessage } from "@/ui/form-message";
import { addGroupAction } from "./actions";
import { changeForm } from "./change-form";
import styles from "./cohort-assignments.module.css";
import { useDialogSave } from "./dialog-save";
import type { ShownKey } from "./draft-change-input";
import type { GroupPlace } from "./group-places";

/**
 * "Tambah kelompok" in a box over the page: the program studi, angkatan
 * and jalur of the new group, and its name, filled in with the code its next group
 * gets until it is changed. A save closes the box; a refusal stays in it.
 */
export function AddGroupButton({
  shown,
  places,
}: {
  /** The draft the button is shown with. */
  shown: ShownKey;
  /** Each program studi, angkatan and jalur of the draft. */
  places: GroupPlace[];
}) {
  const box = useDialogSave(addGroupAction);
  const [placeAt, setPlaceAt] = useState(0);
  const [name, setName] = useState("");
  const place = places[placeAt];

  function choosePlace(at: number) {
    setPlaceAt(at);
    setName(places[at]?.nextName ?? "");
  }

  function open() {
    choosePlace(0);
    box.open();
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!place) return;
    const fields = {
      studyProgramId: String(place.studyProgramId),
      cohortYear: String(place.cohortYear),
      entryPath: place.entryPath,
      name,
    };
    box.send(changeForm(shown, fields));
  }

  if (places.length === 0) return null;
  return (
    <div>
      <button
        type="button"
        className={shared.quiet}
        disabled={box.isSaving}
        onClick={open}
      >
        Tambah kelompok
      </button>
      <FormMessage state={{ error: null, done: box.state.done }} />
      {box.isOpen && (
        <DialogBox
          label="Tambah kelompok"
          onClose={box.closed}
          dialogRef={box.dialog}
        >
          <h2 className={shared.heading}>Tambah kelompok</h2>
          <form onSubmit={send} className={shared.form}>
            <label className={`${shared.field} ${styles.whole}`}>
              Program studi, angkatan dan jalur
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
    </div>
  );
}
