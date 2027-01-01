"use client";

import { useState, useTransition } from "react";
import { DORM_NAMES } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { refusedSave, sentOr } from "@/ui/save-not-sent";
import styles from "./cleaning.module.css";
import { savePastedPlacesAction } from "./cleaning-actions";
import { startToCome } from "./cleaning-floor-table";
import { type PastePlan, planPastedPlaces } from "./cleaning-paste";
import type { DormPlaces } from "./cleaning-places-board";
import { nextRound, startAtOnce } from "./cleaning-rolling";
import { roomWords } from "./cleaning-rows";

const START: FormState = { error: null, done: null };

interface FloorChoice {
  key: string;
  group: DormPlaces;
  floor: number;
}

/** The floors with students of each dorm shown. */
function floorChoices(groups: DormPlaces[]): FloorChoice[] {
  return groups.flatMap((group) =>
    [...new Set(group.rooms.map((room) => room.floor))].map((floor) => ({
      key: `${group.dorm} ${floor}`,
      group,
      floor,
    })),
  );
}

/**
 * The day a pasted list starts unless staff pick another: the last start
 * set on the floor when that is still to come, the next round while its
 * places hold rooms, else at once.
 */
function pasteStart({ group, floor }: FloorChoice, today: string): string {
  const { places, rooms, plan, running } = group;
  const coming = startToCome({ floor, places, rooms }, plan, today);
  if (coming !== null) return coming;
  const isRunning = places.some(
    ({ id, start }) => start?.floor === floor && running.includes(id),
  );
  return isRunning ? nextRound(plan, today) : startAtOnce(plan, today);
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
  today,
}: {
  groups: DormPlaces[];
  today: string;
}) {
  const [picked, setPicked] = useState("");
  /** The day staff picked, or null for the one that fits the floor. */
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [list, setList] = useState("");
  const [state, setState] = useState(START);
  const [pending, startSaving] = useTransition();

  const choices = floorChoices(groups);
  const choice = choices.find((each) => each.key === picked);
  const startsOn = pickedDay ?? (choice ? pasteStart(choice, today) : today);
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
              setPicked(event.currentTarget.value);
              setPickedDay(null);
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
          Mulai giliran
          <input
            type="date"
            className={shared.input}
            value={startsOn}
            onChange={(event) => setPickedDay(event.currentTarget.value)}
          />
        </label>
        <label className={`${shared.field} ${styles.pasteList}`}>
          Satu baris satu tempat, dengan kamar awalnya di belakang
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
