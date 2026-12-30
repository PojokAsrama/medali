"use client";

import { useState, useTransition } from "react";
import { daysAfter } from "@/academic-periods/days-after";
import { DORM_NAMES, type DormId } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import styles from "./cleaning.module.css";
import { savePastedPlacesAction } from "./cleaning-actions";
import { type PastePlan, planPastedPlaces } from "./cleaning-paste";
import type { ListedPlace } from "./cleaning-place-list";
import { roomWords } from "./cleaning-rows";
import type { RoomWithStudents } from "./rooms-with-students";

const START: FormState = { error: null, done: null };

/** A dorm whose places may be pasted, with what it has now. */
interface PasteDorm {
  dorm: DormId;
  places: ListedPlace[];
  rooms: RoomWithStudents[];
}

interface FloorChoice {
  key: string;
  group: PasteDorm;
  floor: number;
}

/** The floors with students of each dorm shown. */
function floorChoices(groups: PasteDorm[]): FloorChoice[] {
  return groups.flatMap((group) =>
    [...new Set(group.rooms.map((room) => room.floor))].map((floor) => ({
      key: `${group.dorm} ${floor}`,
      group,
      floor,
    })),
  );
}

/**
 * The Senin week 1 starts unless staff pick another: this week's, and next
 * week's on a floor already running, whose places stay in their rooms
 * until Minggu.
 */
function firstMonday(choice: FloorChoice | undefined, monday: string): string {
  const isRunning = choice?.group.places.some(
    ({ start }) => start?.floor === choice.floor && start.startsOn <= monday,
  );
  return isRunning ? daysAfter(monday, 7) : monday;
}

/** What each line changes, what cannot be saved, and what is left out. */
function PasteReading({ plan }: { plan: PastePlan }) {
  const { places, faults, unnamed, roomsLeft } = plan;
  return (
    <>
      {faults.length > 0 && (
        <ul className={styles.pasted}>
          {faults.map(({ line, text, reason }) => (
            <li key={line} className={shared.error}>
              Baris {line}: "{text}". {reason}
            </li>
          ))}
        </ul>
      )}
      <ul className={styles.pasted}>
        {places.map(({ name, room, placeId }) => (
          <li key={room.id}>
            <b>{roomWords(room.number)}</b>: {name}{" "}
            <small className={shared.detail}>
              {placeId === null ? "Tempat baru" : "Mengubah tempat yang ada"}
            </small>
          </li>
        ))}
      </ul>
      {roomsLeft.length > 0 && (
        <p className={styles.warning}>
          Belum disebut: {roomsLeft.map((room) => room.number).join(", ")}.
        </p>
      )}
      {unnamed.length > 0 && (
        <p className={styles.warning}>
          Di luar daftar ini, tetap seperti sekarang:{" "}
          {unnamed.map((place) => place.name).join("; ")}. Hapus dari daftar
          lantainya kalau tidak dipakai lagi.
        </p>
      )}
    </>
  );
}

/**
 * "Tempel daftar tempat": the places of one floor, one per line with the
 * room each starts at. The list is pasted and corrected in one box, what
 * is read shows under it at once, and "Simpan daftar" keeps it.
 */
export function CleaningPasteBox({
  groups,
  monday,
}: {
  groups: PasteDorm[];
  /** The Senin of this week. */
  monday: string;
}) {
  const [picked, setPicked] = useState("");
  const [startsOn, setStartsOn] = useState(monday);
  const [list, setList] = useState("");
  const [state, setState] = useState(START);
  const [pending, startSaving] = useTransition();

  const choices = floorChoices(groups);
  const choice = choices.find((each) => each.key === picked);
  const plan =
    choice && list.trim() !== ""
      ? planPastedPlaces(list, { ...choice.group, floor: choice.floor })
      : null;
  const maySave = plan !== null && plan.faults.length === 0 && !pending;

  function save() {
    if (!choice) return;
    const { group, floor } = choice;
    const sent = { dorm: group.dorm, floor: String(floor), startsOn, list };
    startSaving(async () => {
      const after = await sentOr(
        () => savePastedPlacesAction(sent),
        refusedSave,
      );
      setState(after);
      if (after.done) setList("");
    });
  }

  return (
    <details>
      <summary className={shared.link}>Tempel daftar tempat per lantai</summary>
      <div className={styles.placeForm}>
        <label className={shared.field}>
          Asrama dan lantai
          <select
            className={shared.input}
            value={picked}
            onChange={(event) => {
              const key = event.currentTarget.value;
              const next = choices.find((each) => each.key === key);
              setPicked(key);
              setStartsOn(firstMonday(next, monday));
              setState(START);
            }}
          >
            <option value="">Pilih asrama dan lantai…</option>
            {choices.map(({ key, group, floor }) => (
              <option key={key} value={key}>
                {DORM_NAMES[group.dorm]}, lantai {floor}
              </option>
            ))}
          </select>
        </label>
        <label className={shared.field}>
          Minggu ke-1 mulai Senin
          <input
            type="date"
            className={shared.input}
            value={startsOn}
            onChange={(event) => setStartsOn(event.currentTarget.value)}
          />
        </label>
        <label className={`${shared.field} ${styles.pasteList}`}>
          Satu baris satu tempat, dengan kamar minggu ke-1 di belakangnya
          <textarea
            className={shared.input}
            rows={8}
            value={list}
            onChange={(event) => {
              setList(event.currentTarget.value);
              setState(START);
            }}
            placeholder={"Musala - 201\nKoridor 201 s.d. 205 - 202"}
          />
        </label>
        {plan && (
          <div className={styles.pasteList}>
            <PasteReading plan={plan} />
          </div>
        )}
        <div className={shared.actions}>
          <button
            type="button"
            className={shared.button}
            disabled={!maySave}
            onClick={save}
          >
            {pending ? "Menyimpan…" : "Simpan daftar"}
          </button>
        </div>
        <FormMessage state={state} />
      </div>
    </details>
  );
}
