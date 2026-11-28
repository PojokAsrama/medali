"use client";

import shared from "@/ui/data-screen.module.css";
import styles from "./leave.module.css";
import {
  RETURN_NOTE_CHOICES,
  RETURN_NOTE_MAX_LENGTH,
  RETURN_NOTE_WORDS,
} from "./return-note";

/** What the "Catatan" list and the text box of Lainnya hold while they are filled. */
export interface NoteInput {
  choice: string;
  text: string;
}

export const NO_NOTE_YET: NoteInput = { choice: "", text: "" };

/**
 * The "Catatan" list of a return, and the text box that appears when
 * "Lainnya" is chosen. The server checks both again.
 */
export function ReturnNoteField({
  value,
  onChange,
}: {
  value: NoteInput;
  onChange: (next: NoteInput) => void;
}) {
  return (
    <div className={styles.noteField}>
      <label className={styles.recordTime}>
        Catatan
        <select
          className={shared.input}
          value={value.choice}
          onChange={(event) =>
            onChange({ choice: event.target.value, text: value.text })
          }
        >
          <option value="">Pilih catatan</option>
          {RETURN_NOTE_CHOICES.map((choice) => (
            <option key={choice} value={choice}>
              {RETURN_NOTE_WORDS[choice]}
            </option>
          ))}
        </select>
      </label>
      {value.choice === "other" ? (
        <input
          className={shared.input}
          aria-label="Catatan Lainnya"
          placeholder="Tulis catatan"
          maxLength={RETURN_NOTE_MAX_LENGTH}
          value={value.text}
          onChange={(event) =>
            onChange({ choice: value.choice, text: event.target.value })
          }
        />
      ) : null}
    </div>
  );
}
