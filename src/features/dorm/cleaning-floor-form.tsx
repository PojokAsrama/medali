"use client";

import { type FormEvent, useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import styles from "./cleaning.module.css";
import { saveFloorSectorsAction } from "./cleaning-actions";
import {
  floorRows,
  floorStart,
  type ReadRow,
  readFloorRows,
  shuffledRows,
} from "./cleaning-floor-table";
import { PLACE_NAME_MAX_LENGTH } from "./cleaning-ids";
import { morePlacesWords, sectorsStart } from "./cleaning-messages";
import type { DormPlaces } from "./cleaning-places-board";
import { nextRound } from "./cleaning-rolling";
import { roomWords, sectorWords } from "./cleaning-rows";

/** The names of the places each room holds now, by the room's number. */
function heldNow(
  { places }: DormPlaces,
  turns: Record<string, string>,
): Map<string, string[]> {
  const held = new Map<string, string[]>();
  for (const { id, name } of places) {
    const number = turns[id];
    if (number === undefined) continue;
    held.set(number, [...(held.get(number) ?? []), name]);
  }
  return held;
}

function SectorField({
  row,
  now,
  onName,
}: {
  row: ReadRow;
  /** What the room holds now. */
  now: readonly string[];
  onName: (name: string) => void;
}) {
  return (
    <li>
      <label className={shared.field}>
        {roomWords(row.room.number)}
        <input
          className={shared.input}
          value={row.name}
          maxLength={PLACE_NAME_MAX_LENGTH}
          aria-invalid={row.fault !== null}
          onChange={(event) => onName(event.currentTarget.value)}
        />
      </label>
      <small className={shared.detail}>Sekarang: {sectorWords(now)}</small>
      {row.fault !== null && <p className={shared.error}>{row.fault}</p>}
    </li>
  );
}

/**
 * "Atur sektor" of one floor: a row for every room with students, each
 * with the name of the place it gets from the next round on. "Acak" gives
 * the places to other rooms by chance, to be seen before it is kept, and
 * "Simpan sektor" works once every room has one place of its own.
 */
export function CleaningFloorForm({
  group,
  floor,
  today,
  turns,
  onClose,
  onDone,
}: {
  group: DormPlaces;
  floor: number;
  today: string;
  /** The number of the room each place is in now, by the place. */
  turns: Record<string, string>;
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const { dorm, plan } = group;
  const on = { floor, places: group.places, rooms: group.rooms };
  const startsOn = floorStart(on, new Set(group.running), {
    plan,
    today,
    next: nextRound(plan, today),
  });
  const [rows, setRows] = useState(() => floorRows(on, startsOn, plan));
  const [error, setError] = useState<string | null>(null);
  const [pending, startSaving] = useTransition();
  const { rows: read, filled, left, maySave } = readFloorRows(rows, on);
  const now = heldNow(group, turns);

  function rename(at: number, name: string) {
    setRows(rows.map((row, index) => (index === at ? { ...row, name } : row)));
    setError(null);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!maySave) return;
    const sent = {
      dorm,
      floor: String(floor),
      startsOn,
      rows: rows.map(({ room, placeId, name }) => ({
        roomId: room.id,
        placeId: placeId ?? "",
        name,
      })),
    };
    startSaving(async () => {
      const after = await sentOr(
        () => saveFloorSectorsAction(sent),
        refusedSave,
      );
      setError(after.error);
      if (!after.done) return;
      onDone(after.done);
      onClose();
    });
  }

  return (
    <form onSubmit={save} className={styles.sectors} noValidate>
      <p className={styles.note}>
        <b>
          {filled.toLocaleString("id-ID")} dari{" "}
          {rows.length.toLocaleString("id-ID")} kamar sudah punya sektor.
        </b>{" "}
        {sectorsStart(startsOn < today ? today : startsOn)}
      </p>
      {left.length > 0 && (
        <p className={styles.warning}>{morePlacesWords(left)}</p>
      )}
      <ul className={styles.sectorRows}>
        {read.map((row, at) => (
          <SectorField
            key={row.room.id}
            row={row}
            now={now.get(row.room.number) ?? []}
            onName={(name) => rename(at, name)}
          />
        ))}
      </ul>
      <div className={shared.actions}>
        <button
          type="button"
          className={shared.quiet}
          disabled={rows.length < 2 || pending}
          onClick={() => {
            setRows(shuffledRows(rows, now));
            setError(null);
          }}
        >
          Acak
        </button>
        <button
          type="submit"
          className={shared.button}
          disabled={!maySave || pending}
        >
          {pending ? "Menyimpan…" : "Simpan sektor"}
        </button>
        <button type="button" className={shared.link} onClick={onClose}>
          Batal
        </button>
      </div>
      <FormMessage state={{ error, done: null }} />
    </form>
  );
}
