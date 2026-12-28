"use client";

import { type FormEvent, startTransition, useRef, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { useSaveState } from "@/ui/use-save-state";
import { addCareRoomAction, removeCareRoomAction } from "./care-room-actions";
import {
  CARE_ROOM_KIND_WORDS,
  CARE_ROOM_KINDS,
  CARE_ROOM_NAME_MAX,
  type CareRoom,
} from "./care-room-ids";
import { removeRoomQuestion } from "./care-room-words";
import { ChangeButton } from "./change-button";
import styles from "./dorm-health.module.css";

const START: FormState = { error: null, done: null };

function AddCareRoomForm() {
  const fields = useRef<HTMLFormElement>(null);

  async function add(before: FormState, form: FormData): Promise<FormState> {
    const after = await addCareRoomAction(before, form);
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
      <label className={shared.field}>
        Nama ruang
        <input
          name="name"
          className={shared.input}
          maxLength={CARE_ROOM_NAME_MAX}
        />
      </label>
      <label className={shared.field}>
        Jenis
        <select name="kind" className={shared.input}>
          {CARE_ROOM_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {CARE_ROOM_KIND_WORDS[kind]}
            </option>
          ))}
        </select>
      </label>
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Tambah ruang
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/**
 * "Ruang perawatan", for who keeps the list: each room with "Hapus", and
 * the form that adds one. A room someone is in is refused by the server.
 */
export function CareRoomPanel({ rooms }: { rooms: readonly CareRoom[] }) {
  const [removed, setRemoved] = useState<string | null>(null);
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Ruang perawatan</h2>
      <p className={styles.sub}>
        Ruang yang dapat dipilih untuk status Isolasi Asrama. Ruang yang masih
        ditempati tidak dapat dihapus.
      </p>
      <FormMessage state={{ error: null, done: removed }} />
      {rooms.length === 0 ? (
        <p className={shared.empty}>Belum ada ruang perawatan.</p>
      ) : (
        <div className={shared.tableWrap}>
          <table className={`${shared.table} ${shared.stacked}`}>
            <thead>
              <tr>
                <th>Ruang</th>
                <th>Jenis</th>
                <th aria-label="Hapus" />
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => (
                <tr key={room.id}>
                  <td className={shared.rowHeading} data-title="Ruang">
                    <b className={shared.typed}>{room.name}</b>
                  </td>
                  <td data-title="Jenis">{CARE_ROOM_KIND_WORDS[room.kind]}</td>
                  <td>
                    <ChangeButton
                      send={() => removeCareRoomAction(room.id)}
                      question={removeRoomQuestion(room.name)}
                      look={shared.danger}
                      onDone={setRemoved}
                    >
                      Hapus
                    </ChangeButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AddCareRoomForm />
    </section>
  );
}
