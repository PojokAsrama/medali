import Link from "next/link";
import { monthsAfter, monthTitle } from "@/academic-periods/month-grid";
import { DORM_NAMES } from "@/dorms/dorms";
import shared from "@/ui/data-screen.module.css";
import { dayWords } from "./activity-words";
import { WEEKDAYS } from "./cleaning-rolling-words";
import { COMPANION_DORM_IDS } from "./companion-dorms";
import styles from "./kaping.module.css";
import { kapingAddress } from "./kaping-address";
import { KapingDayForm } from "./kaping-day-form";
import { type KapingChoice, NO_TEAM, seenKey } from "./kaping-input";
import { groupWords, KAPING_GROUPS, membershipOn } from "./kaping-pattern";
import type { InCharge, KapingDay } from "./kaping-schedule";
import type { KapingMember } from "./kaping-store";
import { type KapingRow, KapingTeamForm } from "./kaping-team-form";

/** "Tim A", "KI: Senin, Selasa", or "Tanpa tim". */
export function choiceWords({ group, weekdays }: KapingChoice): string {
  if (group === null) return "Tanpa tim";
  if (group !== "ki") return groupWords(group);
  return `KI: ${weekdays.map((day) => WEEKDAYS[day]).join(", ")}`;
}

/** "Jadwal Anda": the team of the Kaping who looks, and their next days. */
export function OwnKapingPanel({
  member,
  days,
  today,
}: {
  member: KapingMember;
  days: string[];
  today: string;
}) {
  const now = membershipOn(member.memberships, today) ?? NO_TEAM;
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Jadwal Anda</h2>
      <p>{choiceWords(now)}</p>
      {days.length === 0 ? (
        <p className={shared.empty}>
          Belum ada jadwal in-charge dalam lima pekan ke depan.
        </p>
      ) : (
        <ul className={shared.lines}>
          {days.map((day) => (
            <li key={day}>
              {dayWords(day)}
              {day === today && " (hari ini)"}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function NamesOfDorm({ people }: { people: InCharge[] }) {
  return (
    <>
      {COMPANION_DORM_IDS.map((dorm) => {
        const here = people.filter((one) => one.dorm === dorm);
        if (here.length === 0) return null;
        const names = here.map(({ name, isKi }) =>
          isKi ? `${name} (KI)` : name,
        );
        return (
          <p key={dorm}>
            <b>{DORM_NAMES[dorm]}:</b> {names.join(", ")}
          </p>
        );
      })}
    </>
  );
}

function peopleWords(people: InCharge[]): string {
  const ki = people.filter(({ isKi }) => isKi).length;
  const team = `${people.length - ki} orang`;
  return ki === 0 ? team : `${team} dan ${ki} KI`;
}

/** "Jadwal in-charge": every day of a month with who is in charge. */
export function KapingSchedulePanel({
  month,
  days,
  today,
  mayManage,
}: {
  month: string;
  days: KapingDay[];
  today: string;
  mayManage: boolean;
}) {
  return (
    <section className={shared.panel}>
      <div className={styles.head}>
        <h2 className={shared.heading}>Jadwal in-charge {monthTitle(month)}</h2>
        <nav className={shared.actions} aria-label="Bulan">
          <Link
            href={kapingAddress(monthsAfter(month, -1))}
            className={shared.quiet}
            aria-label="Bulan sebelumnya"
            scroll={false}
          >
            ‹
          </Link>
          <Link
            href={kapingAddress(monthsAfter(month, 1))}
            className={shared.quiet}
            aria-label="Bulan berikutnya"
            scroll={false}
          >
            ›
          </Link>
        </nav>
      </div>
      <ul className={styles.rows}>
        {days.map(({ day, team, isChanged, inCharge }) => (
          <li key={day}>
            <details className={styles.day} open={day === today}>
              <summary>
                <b>{dayWords(day)}</b> · {groupWords(team)}
                {isChanged && " · Diganti"} · {peopleWords(inCharge)}
                {day === today && " · Hari ini"}
              </summary>
              {inCharge.length === 0 ? (
                <p className={shared.empty}>Belum ada anggota.</p>
              ) : (
                <NamesOfDorm people={inCharge} />
              )}
              {mayManage && day >= today && (
                <KapingDayForm day={day} team={team} />
              )}
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A row of "Atur tim" or "Tim Kaping": the last team set, and when it starts. */
function rowOf(member: KapingMember, today: string): KapingRow {
  const last = member.memberships.at(-1);
  const now = membershipOn(member.memberships, today) ?? NO_TEAM;
  const startsLater = last !== undefined && last.startsOn > today;
  const { studentId, name, nim, dorm } = member;
  return {
    studentId,
    name,
    nim,
    dorm,
    choice: last ?? NO_TEAM,
    seen: seenKey(last),
    startsLater,
    note: startsLater
      ? `Mulai ${dayWords(last.startsOn)}. Sekarang ${choiceWords(now)}.`
      : null,
  };
}

/** Where a choice stands in the list: the teams, KI, then who has none. */
function placeOf({ group }: KapingChoice): number {
  return group === null ? KAPING_GROUPS.length : KAPING_GROUPS.indexOf(group);
}

/** "Tim Kaping": the active Kaping by team, to set or only to see. */
export function KapingTeamsPanel({
  members,
  today,
  mayManage,
}: {
  members: KapingMember[];
  today: string;
  mayManage: boolean;
}) {
  const rows = members
    .filter(({ isActive }) => isActive)
    .map((member) => rowOf(member, today))
    .sort((a, b) => placeOf(a.choice) - placeOf(b.choice));
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Tim Kaping</h2>
      <p className={shared.detail}>
        Tim A sampai E bertugas Senin sampai Jumat, lalu bergiliran Sabtu dan
        Minggu. Kaping KI bertugas pada harinya masing-masing. Daftarnya dari
        tab Kakak pendamping yang aktif.
      </p>
      {rows.length === 0 && (
        <p className={shared.empty}>Belum ada kakak pendamping yang aktif.</p>
      )}
      {rows.length > 0 && mayManage && (
        <KapingTeamForm rows={rows} today={today} />
      )}
      {rows.length > 0 && !mayManage && (
        <ul className={styles.rows}>
          {rows.map(({ studentId, name, nim, dorm, choice, note }) => (
            <li key={studentId} className={styles.row}>
              <span>
                <b>{name}</b>
                <small className={shared.detail}>
                  {nim} · {DORM_NAMES[dorm]}
                </small>
                {note !== null && (
                  <small className={shared.detail}>{note}</small>
                )}
              </span>
              <span>{choiceWords(choice)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
