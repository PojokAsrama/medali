"use client";

import { type FormEvent, startTransition, useState } from "react";
import { DORM_NAMES } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { useSaveState } from "@/ui/use-save-state";
import { dayWords } from "./activity-words";
import styles from "./cleaning.module.css";
import { JUMP_MAX } from "./cleaning-ids";
import type { DormPlaces } from "./cleaning-places-board";
import {
  type Rolling,
  rollingOn,
  startAfterChange,
  withRolling,
} from "./cleaning-rolling";
import { setRollingAction } from "./cleaning-rolling-actions";
import {
  exampleOf,
  rollingWords,
  unfairFloors,
  WEEKDAYS,
} from "./cleaning-rolling-words";
import { roomWords, sectorWords } from "./cleaning-rows";

const START: FormState = { error: null, done: null };
/** Senin first, as the week runs. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const JUMPS = Array.from({ length: JUMP_MAX }, (_, at) => at + 1);

/** What the choices would do: the jump per floor, and four rounds of a room. */
function RollingExample({
  group,
  rolling,
  today,
}: {
  group: DormPlaces;
  rolling: Rolling;
  today: string;
}) {
  const after = withRolling(group.plan, rolling, today);
  const startsOn = after.at(-1)?.startsOn ?? today;
  const plans = { before: group.plan, after };
  const places = group.places.map(({ id, name, start, heldRoomId }) => ({
    id,
    name,
    heldRoomId: heldRoomId ?? null,
    start: start && {
      ...start,
      startsOn: startAfterChange(start.startsOn, plans, today),
    },
  }));
  const example = exampleOf(places, group.rooms, after, startsOn);
  const unfair = unfairFloors(rolling.jump, group.rooms);
  return (
    <>
      {unfair.length > 0 && (
        <p className={styles.warning}>
          Dengan lompatan {rolling.jump}, sebagian kamar tidak akan pernah
          kebagian sebagian sektor. Jadi {unfair.join("; ")}.
        </p>
      )}
      {example && (
        <div className={styles.note}>
          Contoh {roomWords(example.room.number)}, lantai {example.room.floor}:
          <ol className={styles.pasted}>
            {example.rounds.map((round) => (
              <li key={round.startsOn}>
                {dayWords(round.startsOn)}: <b>{sectorWords(round.places)}</b>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}

function RollingForm({ group, today }: { group: DormPlaces; today: string }) {
  const last = group.plan.at(-1);
  const [rolling, setRolling] = useState<Rolling>(
    last ?? rollingOn(group.plan, today),
  );
  const [state, save, pending] = useSaveState(setRollingAction, START);
  const change = (part: Partial<Rolling>) =>
    setRolling({ ...rolling, ...part });

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => save(form));
  }

  return (
    <form onSubmit={send} className={styles.placeForm} noValidate>
      <input type="hidden" name="dorm" value={group.dorm} />
      <label className={shared.field}>
        Kapan pindah
        <select
          name="moves"
          className={shared.input}
          value={rolling.weekday ?? "daily"}
          onChange={(event) => {
            const picked = event.currentTarget.value;
            change({ weekday: picked === "daily" ? null : Number(picked) });
          }}
        >
          <option value="daily">Setiap hari</option>
          {WEEK.map((weekday) => (
            <option key={weekday} value={weekday}>
              Setiap {WEEKDAYS[weekday]}
            </option>
          ))}
        </select>
      </label>
      <label className={shared.field}>
        Arah
        <select
          name="way"
          className={shared.input}
          value={rolling.backward ? "backward" : "forward"}
          onChange={(event) =>
            change({ backward: event.currentTarget.value === "backward" })
          }
        >
          <option value="forward">Maju, ke nomor kamar lebih besar</option>
          <option value="backward">Mundur, ke nomor kamar lebih kecil</option>
        </select>
      </label>
      <label className={shared.field}>
        Lompatan
        <select
          name="jump"
          className={shared.input}
          value={rolling.jump ?? ""}
          onChange={(event) => {
            const picked = event.currentTarget.value;
            change({ jump: picked === "" ? null : Number(picked) });
          }}
        >
          <option value="">Otomatis: 7 kamar, atau 5</option>
          {JUMPS.map((jump) => (
            <option key={jump} value={jump}>
              {jump} kamar
            </option>
          ))}
        </select>
      </label>
      <div className={styles.pasteList}>
        <RollingExample group={group} rolling={rolling} today={today} />
      </div>
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Simpan perpindahan
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/**
 * "Perpindahan sektor" for those who manage the cleaning: how the places
 * of each dorm shown move now and from a day set to come, and the form
 * that changes when, which way and how many rooms, with what it would do.
 */
export function CleaningRollingPanel({
  groups,
  today,
}: {
  groups: DormPlaces[];
  today: string;
}) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Perpindahan sektor</h2>
      <p className={styles.sub}>
        Sektor pindah dari kamar ke kamar di lantai yang sama supaya satu kamar
        tidak membersihkan sektor yang sama terus. Atur kapan, ke arah mana, dan
        berapa kamar sekali pindah.
      </p>
      {groups.map((group) => {
        const coming = group.plan.find((each) => each.startsOn > today);
        return (
          <div key={group.dorm} className={styles.proof}>
            <h3 className={styles.dormTitle}>{DORM_NAMES[group.dorm]}</h3>
            <p className={styles.note}>
              {rollingWords(rollingOn(group.plan, today))}.
            </p>
            {coming && (
              <p className={styles.note}>
                Mulai {dayWords(coming.startsOn)}: {rollingWords(coming)}.
              </p>
            )}
            <details>
              <summary className={shared.link}>Ubah perpindahan</summary>
              <RollingForm group={group} today={today} />
            </details>
          </div>
        );
      })}
    </section>
  );
}
