"use client";

import { type FormEvent, useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import styles from "./cleaning.module.css";
import {
  changeCleaningPlaceAction,
  joinCleaningPlacesAction,
} from "./cleaning-actions";
import { PLACE_NAME_MAX_LENGTH } from "./cleaning-ids";
import { PlaceNameField, PlaceStartFields } from "./cleaning-place-fields";
import type { CleaningPlace, ListedPlace } from "./cleaning-place-list";
import type { RoomWithStudents } from "./rooms-with-students";

interface EditFormProps {
  onClose: () => void;
  /** Told what was done, once it was. */
  onDone: (text: string) => void;
}

/** Sends a form of a place, and keeps what it answers when refused. */
function useSending({ onClose, onDone }: EditFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startSending] = useTransition();

  function send(save: () => Promise<FormState>) {
    startSending(async () => {
      const after = await sentOr(save, refusedSave);
      setError(after.error);
      if (!after.done) return;
      onDone(after.done);
      onClose();
    });
  }

  return { error, pending, send };
}

function FormEnd({
  error,
  pending,
  save,
  onClose,
}: {
  error: string | null;
  pending: boolean;
  save: string;
  onClose: () => void;
}) {
  return (
    <>
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          {save}
        </button>
        <button type="button" className={shared.link} onClick={onClose}>
          Batal
        </button>
      </div>
      <FormMessage state={{ error, done: null }} />
    </>
  );
}

/** "Ubah": the name of a place, and where it starts in the order. */
export function ChangePlaceForm({
  place,
  rooms,
  startsOn,
  ...told
}: EditFormProps & {
  place: ListedPlace;
  rooms: RoomWithStudents[];
  /** The day a place without a start gets. */
  startsOn: string;
}) {
  const { error, pending, send } = useSending(told);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    send(() => changeCleaningPlaceAction(place.id, form));
  }

  return (
    <form onSubmit={save} className={styles.placeForm} noValidate>
      <PlaceNameField label="Nama tempat" name={place.name} />
      <PlaceStartFields rooms={rooms} start={place.start} startsOn={startsOn} />
      <FormEnd
        error={error}
        pending={pending}
        save="Simpan"
        onClose={told.onClose}
      />
    </form>
  );
}

/**
 * "Gabungkan": a place and another one of its floor become one, with a
 * name that starts as both names.
 */
export function JoinPlacesForm({
  place,
  others,
  ...told
}: EditFormProps & {
  place: CleaningPlace;
  /** The other places of its floor. */
  others: CleaningPlace[];
}) {
  const { error, pending, send } = useSending(told);
  const [otherId, setOtherId] = useState("");
  const [name, setName] = useState(place.name);

  function pick(id: string) {
    setOtherId(id);
    const other = others.find((each) => each.id === id);
    setName(other ? `${place.name} & ${other.name}` : place.name);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(() => joinCleaningPlacesAction(place.id, otherId, name));
  }

  return (
    <form onSubmit={save} className={styles.placeForm} noValidate>
      <label className={shared.field}>
        Gabungkan {place.name} dengan
        <select
          className={shared.input}
          value={otherId}
          onChange={(event) => pick(event.currentTarget.value)}
        >
          <option value="">Pilih tempat di lantai ini…</option>
          {others.map((other) => (
            <option key={other.id} value={other.id}>
              {other.name}
            </option>
          ))}
        </select>
      </label>
      <label className={shared.field}>
        Nama setelah digabung
        <input
          className={shared.input}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          maxLength={PLACE_NAME_MAX_LENGTH}
        />
      </label>
      <FormEnd
        error={error}
        pending={pending}
        save="Gabungkan"
        onClose={told.onClose}
      />
    </form>
  );
}
