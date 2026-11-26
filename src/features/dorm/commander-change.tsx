"use client";

import { useState } from "react";
import type { FloorCommander } from "@/dorms/floor-commanders";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";
import { chooseCommanderRoomAction } from "./commander-actions";

const START: FormState = { error: null, done: null };

/**
 * "Ganti" of one floor on "Komandan lantai": the rooms of the floor with
 * residents that day, the commander room picked, and "Simpan".
 */
export function CommanderChange({
  commander,
  day,
}: {
  commander: FloorCommander;
  day: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const [state, save, pending] = useSaveState(chooseCommanderRoomAction, START);
  const { floor, room, rooms } = commander;
  if (!isOpen) {
    return (
      <>
        <button
          type="button"
          className={shared.link}
          onClick={() => setOpen(true)}
          aria-label={`Ganti kamar komandan lantai ${floor.floor}`}
        >
          Ganti
        </button>
        <FormMessage state={state} />
      </>
    );
  }
  return (
    <form
      className={styles.countForm}
      onSubmit={(event) => sendForm(event, save)}
    >
      <input type="hidden" name="dorm" value={floor.dorm} />
      <input type="hidden" name="floor" value={floor.floor} />
      <input type="hidden" name="day" value={day} />
      <label className={shared.field}>
        <span className={shared.label}>Kamar komandan</span>
        <select
          name="room"
          className={shared.input}
          defaultValue={room ?? undefined}
        >
          {rooms.map((number) => (
            <option key={number} value={number}>
              Kamar {number}
            </option>
          ))}
        </select>
      </label>
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Simpan
        </button>
        <button
          type="button"
          className={shared.quiet}
          onClick={() => setOpen(false)}
        >
          Batal
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
