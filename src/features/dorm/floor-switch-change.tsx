"use client";

import { useState } from "react";
import type { CommandedFloor } from "@/dorms/floor-commanders";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";
import { changeFloorSwitchAction } from "./floor-switch-actions";

const START: FormState = { error: null, done: null };

/**
 * "Nyalakan" or "Matikan" of one floor's presensi and pembersihan in
 * MEDALI, with the date it opens from.
 */
export function FloorSwitchChange({
  floor,
  isOn,
  today,
}: {
  floor: CommandedFloor;
  isOn: boolean;
  today: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const [state, save, pending] = useSaveState(changeFloorSwitchAction, START);
  const verb = isOn ? "Matikan" : "Nyalakan";
  if (!isOpen) {
    return (
      <>
        <button
          type="button"
          className={shared.link}
          onClick={() => setOpen(true)}
          aria-label={`${verb} presensi dan pembersihan lantai ${floor.floor}`}
        >
          {verb}
        </button>
        <FormMessage state={state} />
      </>
    );
  }
  return (
    <form
      className={styles.countForm}
      onSubmit={(event) => {
        sendForm(event, save);
        setOpen(false);
      }}
    >
      <input type="hidden" name="dorm" value={floor.dorm} />
      <input type="hidden" name="floor" value={floor.floor} />
      <input type="hidden" name="state" value={isOn ? "off" : "on"} />
      {!isOn && (
        <label className={shared.field}>
          <span className={shared.label}>Menyala mulai</span>
          <input
            type="date"
            name="opensOn"
            className={shared.input}
            min={today}
            defaultValue={today}
            required
          />
        </label>
      )}
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          {verb}
        </button>
        <button
          type="button"
          className={shared.quiet}
          onClick={() => setOpen(false)}
        >
          Batal
        </button>
      </div>
    </form>
  );
}
