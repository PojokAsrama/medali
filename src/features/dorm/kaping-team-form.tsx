"use client";

import { useState } from "react";
import { daysAfter } from "@/academic-periods/days-after";
import { DORM_NAMES, type DormId } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import { WEEKDAYS } from "./cleaning-rolling-words";
import styles from "./kaping.module.css";
import { saveKapingTeamsAction } from "./kaping-actions";
import { KAPING_START_DAYS_MAX, type KapingChoice } from "./kaping-input";
import { groupWords, KAPING_GROUPS } from "./kaping-pattern";

const START: FormState = { error: null, done: null };
/** Senin first, as the week runs. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** One active Kaping with the last team set for them. */
export interface KapingRow {
  studentId: string;
  name: string;
  nim: string;
  dorm: DormId;
  choice: KapingChoice;
  /** That team and its start, as `seenKey` writes it. */
  seen: string;
  /** Whether that team has yet to start. */
  startsLater: boolean;
  /** What the list says of a team that starts later, or null. */
  note: string | null;
}

function TeamRow({ row }: { row: KapingRow }) {
  const { studentId, name, nim, dorm, choice, seen, note } = row;
  const [group, setGroup] = useState<string>(choice.group ?? "");
  return (
    <li className={styles.row}>
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name={`seen ${studentId}`} value={seen} />
      <span>
        <b>{name}</b>
        <small className={shared.detail}>
          {nim} · {DORM_NAMES[dorm]}
        </small>
        {note !== null && <small className={shared.detail}>{note}</small>}
      </span>
      <select
        name={`group ${studentId}`}
        className={shared.input}
        aria-label={`Tim ${name}`}
        value={group}
        onChange={(event) => setGroup(event.currentTarget.value)}
      >
        <option value="">Tanpa tim</option>
        {KAPING_GROUPS.map((each) => (
          <option key={each} value={each}>
            {groupWords(each)}
          </option>
        ))}
      </select>
      {row.startsLater && (
        <label className={styles.weekday}>
          <input type="checkbox" name={`move ${studentId}`} value="1" />
          Pindahkan tanggal mulainya
        </label>
      )}
      {group === "ki" && (
        <fieldset className={styles.weekdays}>
          <legend className={shared.detail}>Hari bertugas</legend>
          {WEEK.map((weekday) => (
            <label key={weekday} className={styles.weekday}>
              <input
                type="checkbox"
                name={`weekday ${studentId}`}
                value={weekday}
                defaultChecked={choice.weekdays.includes(weekday)}
              />
              {WEEKDAYS[weekday]}
            </label>
          ))}
        </fieldset>
      )}
    </li>
  );
}

/**
 * "Atur tim": a team for each active Kaping, and the day the changes
 * start. Only the rows that were changed are kept.
 */
export function KapingTeamForm({
  rows,
  today,
}: {
  rows: KapingRow[];
  today: string;
}) {
  const [state, save, pending] = useSaveState(saveKapingTeamsAction, START);
  return (
    <form onSubmit={(event) => sendForm(event, save)} noValidate>
      <ul className={styles.rows}>
        {rows.map((row) => (
          // Made anew once the team kept is another.
          <TeamRow key={`${row.studentId} ${row.seen}`} row={row} />
        ))}
      </ul>
      <label className={shared.field}>
        Berlaku mulai
        <input
          type="date"
          name="startsOn"
          className={shared.input}
          defaultValue={today}
          min={today}
          max={daysAfter(today, KAPING_START_DAYS_MAX)}
        />
      </label>
      <p className={shared.detail}>
        Hanya Kaping yang timnya diubah yang disimpan. Tanggal sebelumnya tetap
        memakai tim lama, dan rencana sesudahnya diganti.
      </p>
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Simpan tim
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
