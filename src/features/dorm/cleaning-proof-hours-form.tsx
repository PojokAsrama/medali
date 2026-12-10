"use client";

import { type FormEvent, startTransition } from "react";
import type { DormId } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { useSaveState } from "@/ui/use-save-state";
import type { ProofHours } from "./cleaning-proof-hours";
import { setProofHoursAction } from "./cleaning-proof-hours-actions";

const START: FormState = { error: null, done: null };

const FIELDS: { name: keyof ProofHours; label: string }[] = [
  { name: "opensAt", label: "Buka" },
  { name: "onTimeUntil", label: "Batas tepat waktu" },
  { name: "closesAt", label: "Tutup" },
];

/**
 * The form of "Jam kirim bukti" of one dorm: buka, batas tepat waktu and
 * tutup, saved from the next day on. It starts on `start`, the hours set
 * last.
 */
export function ProofHoursForm({
  dorm,
  start,
}: {
  dorm: DormId;
  start: ProofHours;
}) {
  const [state, save, pending] = useSaveState(setProofHoursAction, START);

  // Sent from here, not by the browser: the browser empties a sent form,
  // and refused hours must stay to be corrected.
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => save(form));
  }

  return (
    <form onSubmit={send} className={shared.form} noValidate>
      <input type="hidden" name="dorm" value={dorm} />
      {FIELDS.map((field) => (
        <label key={field.name} className={shared.field}>
          {field.label}
          <input
            name={field.name}
            type="time"
            className={shared.input}
            defaultValue={start[field.name]}
          />
        </label>
      ))}
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Simpan jam
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
