"use client";

import { type FormEvent, startTransition, useRef, useState } from "react";
import { DORM_NAMES, type DormId } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { useSaveState } from "@/ui/use-save-state";
import { addCleaningPlaceAction } from "./cleaning-actions";
import { PlaceNameField, PlaceStartFields } from "./cleaning-place-fields";
import { type RollingPlan, startAtOnce } from "./cleaning-rolling";
import type { RoomWithStudents } from "./rooms-with-students";

const START: FormState = { error: null, done: null };

/** A dorm a place may be added to, with the rooms that may hold it. */
export interface PlaceDorm {
  dorm: DormId;
  rooms: RoomWithStudents[];
  plan: RollingPlan;
}

/**
 * The form "Tambah tempat": a name, the dorm it belongs to, and its floor
 * with the room that holds it first and the day it starts there.
 */
export function AddPlaceForm({
  dorms,
  formDorm,
  today,
}: {
  dorms: PlaceDorm[];
  formDorm: DormId;
  today: string;
}) {
  const fields = useRef<HTMLFormElement>(null);
  const [dorm, setDorm] = useState<DormId>(formDorm);
  const { rooms = [], plan = [] } =
    dorms.find((each) => each.dorm === dorm) ?? {};

  async function add(before: FormState, form: FormData): Promise<FormState> {
    const after = await addCleaningPlaceAction(before, form);
    if (after.done) fields.current?.reset();
    return after;
  }

  const [state, save, pending] = useSaveState(add, START);

  // Sent from here, not by the browser: the browser empties a sent form,
  // and a refused name must stay to be corrected.
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => save(form));
  }

  return (
    <form ref={fields} onSubmit={send} className={shared.form} noValidate>
      <PlaceNameField label="Nama tempat baru" name="" />
      <label className={shared.field}>
        Asrama
        <select
          name="dorm"
          className={shared.input}
          value={dorm}
          onChange={(event) => {
            const sent = event.currentTarget.value;
            const next = dorms.find((each) => each.dorm === sent);
            if (next) setDorm(next.dorm);
          }}
        >
          {dorms.map((each) => (
            <option key={each.dorm} value={each.dorm}>
              {DORM_NAMES[each.dorm]}
            </option>
          ))}
        </select>
      </label>
      {/* Made anew for each dorm picked, as each has rooms of its own. */}
      <PlaceStartFields
        key={dorm}
        rooms={rooms}
        start={null}
        startsOn={startAtOnce(plan, today)}
      />
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Tambah tempat
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
