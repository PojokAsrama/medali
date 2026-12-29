"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { daysAfter } from "@/academic-periods/days-after";
import { WORSHIP_GROUP_WORDS } from "@/dorms/worship-groups";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { SEARCH_TEXT_MAX } from "@/ui/search-text";
import { sendForm } from "@/ui/send-form";
import { useFound } from "@/ui/use-found";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";
import { activitiesAddress } from "./activities-address";
import { dayWords } from "./activity-words";
import { DaySwitch } from "./day-switch";
import {
  changeOfficerAction,
  searchGroupResidentsAction,
} from "./worship-officer-actions";
import type { Officer, OfficerPanelView } from "./worship-officer-view";

const START: FormState = { error: null, done: null };

/** One button that changes the staff or the duties. */
function ChangeButton({
  view,
  op,
  studentId,
  words,
  label,
}: {
  view: OfficerPanelView;
  op: string;
  studentId?: string;
  words: string;
  label?: string;
}) {
  const [state, save, pending] = useSaveState(changeOfficerAction, START);
  return (
    <form onSubmit={(event) => sendForm(event, save)}>
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="group" value={view.group} />
      <input type="hidden" name="day" value={view.day} />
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

function Who({ officer }: { officer: Officer }) {
  return (
    <span className={styles.countWho}>
      <b>{officer.name}</b>
      <span className={shared.detail}>{officer.nim}</span>
      {officer.isIneligible && (
        <span className={shared.detail}>
          Tidak lagi penghuni kelompok ini; tidak dapat mengisi.
        </span>
      )}
    </span>
  );
}

function AddStaff({ view }: { view: OfficerPanelView }) {
  const [query, setQuery] = useState("");
  const search = useCallback(
    (text: string) => searchGroupResidentsAction(view.group, text),
    [view.group],
  );
  const found = useFound(query, search);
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
            <Who officer={officer} />
            <ChangeButton
              view={view}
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
 * "Petugas Kerohanian": who is on duty on the date, and the staff list of
 * the group. Duties of days gone by are only shown.
 */
export function OfficerPanel({
  view,
  today,
}: {
  view: OfficerPanelView;
  today: string;
}) {
  const { group, groups, day, duty, staff } = view;
  const isChangeable = day >= today;
  const onDuty = new Set(duty.map((officer) => officer.id));
  return (
    <section className={shared.panel}>
      <div className={styles.head}>
        <div>
          <h2 className={`${shared.heading} ${styles.title}`}>
            Petugas Kerohanian
          </h2>
          <p className={styles.quietLine}>
            {WORSHIP_GROUP_WORDS[group]} · {dayWords(day)}
          </p>
        </div>
        <DaySwitch
          view="petugas"
          day={day}
          today={today}
          group={group}
          leaveQuestion={null}
        />
      </div>
      {groups.length > 1 && (
        <ul className={styles.chips}>
          {groups.map((each) => (
            <li key={each}>
              <Link
                href={activitiesAddress(
                  {
                    view: "petugas",
                    day,
                    page: 1,
                    counted: null,
                    floor: null,
                    group: each,
                  },
                  today,
                )}
                className={styles.choice}
                aria-current={each === group ? "true" : undefined}
                scroll={false}
              >
                {WORSHIP_GROUP_WORDS[each]}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <h3 className={shared.sectionHeading}>Bertugas</h3>
      {duty.length === 0 && (
        <p className={shared.empty}>Belum ada petugas pada tanggal ini.</p>
      )}
      <ul className={styles.countList}>
        {duty.map((officer) => (
          <li key={officer.id} className={styles.countRow}>
            <Who officer={officer} />
            {isChangeable && (
              <ChangeButton
                view={view}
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
          key={`${group} ${day}`}
          view={view}
          op="copy"
          words={`Salin hari sebelumnya (${dayWords(daysAfter(day, -1))})`}
        />
      )}
      <h3 className={shared.sectionHeading}>Staf</h3>
      {staff.length === 0 && <p className={shared.empty}>Belum ada staf.</p>}
      <ul className={styles.countList}>
        {staff.map((officer) => (
          <li key={officer.id} className={styles.countRow}>
            <Who officer={officer} />
            <span className={shared.actions}>
              {isChangeable && !onDuty.has(officer.id) && (
                <ChangeButton
                  view={view}
                  op="add_duty"
                  studentId={officer.id}
                  words="Jadwalkan"
                  label={`Jadwalkan ${officer.name}`}
                />
              )}
              <ChangeButton
                view={view}
                op="remove_staff"
                studentId={officer.id}
                words="Keluarkan"
                label={`Keluarkan ${officer.name}`}
              />
            </span>
          </li>
        ))}
      </ul>
      <AddStaff key={group} view={view} />
    </section>
  );
}
