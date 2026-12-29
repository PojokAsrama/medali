"use client";

import { type ReactNode, useState } from "react";
import { daysAfter } from "@/academic-periods/days-after";
import type { WorshipGroup } from "@/dorms/worship-groups";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { SEARCH_TEXT_MAX } from "@/ui/search-text";
import { sendForm } from "@/ui/send-form";
import { useFound } from "@/ui/use-found";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";
import { dayWords } from "./activity-words";
import { DaySwitch } from "./day-switch";
import type { Officer } from "./worship-officer-view";

const START: FormState = { error: null, done: null };

/** What tells one kind of officers from another. */
export interface Roster {
  /** "Petugas Kerohanian" or "Petugas Konsumsi". */
  title: string;
  /** The list of the screen it is, kept as the day changes. */
  list: "petugas" | "konsumsi";
  group?: WorshipGroup | undefined;
  /** Why one on the staff list can no longer be on duty. */
  ineligible: string;
  change: (before: FormState, form: FormData) => Promise<FormState>;
  search: (query: string) => Promise<Officer[]>;
}

export interface RosterView {
  day: string;
  duty: Officer[];
  staff: Officer[];
}

/** One button that changes the staff or the duties. */
function ChangeButton({
  roster,
  day,
  op,
  studentId,
  words,
  label,
}: {
  roster: Roster;
  day: string;
  op: string;
  studentId?: string;
  words: string;
  label?: string;
}) {
  const [state, save, pending] = useSaveState(roster.change, START);
  return (
    <form onSubmit={(event) => sendForm(event, save)}>
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="group" value={roster.group ?? ""} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="studentId" value={studentId ?? ""} />
      <button
        type="submit"
        className={shared.quiet}
        disabled={pending}
        aria-label={label}
      >
        {words}
      </button>
      {state.error !== null && <FormMessage state={state} />}
    </form>
  );
}

function Who({ officer, roster }: { officer: Officer; roster: Roster }) {
  return (
    <span className={styles.countWho}>
      <b>{officer.name}</b>
      <span className={shared.detail}>{officer.nim}</span>
      {officer.isIneligible && (
        <span className={shared.detail}>{roster.ineligible}</span>
      )}
    </span>
  );
}

function AddStaff({ view, roster }: { view: RosterView; roster: Roster }) {
  const [query, setQuery] = useState("");
  const found = useFound(query, roster.search);
  const listed = new Set(view.staff.map((officer) => officer.id));
  const offered = found.filter((officer) => !listed.has(officer.id));
  return (
    <>
      <input
        type="search"
        className={shared.input}
        aria-label="Tambah staf"
        placeholder="Tambah staf: ketik nama atau NIM"
        value={query}
        maxLength={SEARCH_TEXT_MAX}
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul className={styles.countList}>
        {offered.map((officer) => (
          <li key={officer.id} className={styles.countRow}>
            <Who officer={officer} roster={roster} />
            <ChangeButton
              roster={roster}
              day={view.day}
              op="add_staff"
              studentId={officer.id}
              words="Tambah"
              label={`Tambah ${officer.name}`}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Who is on duty on the date, and the staff list. Duties of days gone by
 * are only shown. `about` says whose, and `children` sits above the lists.
 */
export function RosterPanel({
  view,
  roster,
  today,
  about,
  children,
}: {
  view: RosterView;
  roster: Roster;
  today: string;
  about: string;
  children?: ReactNode;
}) {
  const { day, duty, staff } = view;
  const isChangeable = day >= today;
  const onDuty = new Set(duty.map((officer) => officer.id));
  return (
    <section className={shared.panel}>
      <div className={styles.head}>
        <div>
          <h2 className={`${shared.heading} ${styles.title}`}>
            {roster.title}
          </h2>
          <p className={styles.quietLine}>{about}</p>
        </div>
        <DaySwitch
          view={roster.list}
          day={day}
          today={today}
          group={roster.group}
          leaveQuestion={null}
        />
      </div>
      {children}
      <h3 className={shared.sectionHeading}>Bertugas</h3>
      {duty.length === 0 && (
        <p className={shared.empty}>Belum ada petugas pada tanggal ini.</p>
      )}
      <ul className={styles.countList}>
        {duty.map((officer) => (
          <li key={officer.id} className={styles.countRow}>
            <Who officer={officer} roster={roster} />
            {isChangeable && (
              <ChangeButton
                roster={roster}
                day={day}
                op="remove_duty"
                studentId={officer.id}
                words="Batalkan"
                label={`Batalkan tugas ${officer.name}`}
              />
            )}
          </li>
        ))}
      </ul>
      {isChangeable && (
        <ChangeButton
          // Made anew for each date, so no refusal of another stays.
          key={`${roster.group} ${day}`}
          roster={roster}
          day={day}
          op="copy"
          words={`Salin hari sebelumnya (${dayWords(daysAfter(day, -1))})`}
        />
      )}
      <h3 className={shared.sectionHeading}>Staf</h3>
      {staff.length === 0 && <p className={shared.empty}>Belum ada staf.</p>}
      <ul className={styles.countList}>
        {staff.map((officer) => (
          <li key={officer.id} className={styles.countRow}>
            <Who officer={officer} roster={roster} />
            <span className={shared.actions}>
              {isChangeable && !onDuty.has(officer.id) && (
                <ChangeButton
                  roster={roster}
                  day={day}
                  op="add_duty"
                  studentId={officer.id}
                  words="Jadwalkan"
                  label={`Jadwalkan ${officer.name}`}
                />
              )}
              <ChangeButton
                roster={roster}
                day={day}
                op="remove_staff"
                studentId={officer.id}
                words="Keluarkan"
                label={`Keluarkan ${officer.name}`}
              />
            </span>
          </li>
        ))}
      </ul>
      <AddStaff key={roster.group} view={view} roster={roster} />
    </section>
  );
}
