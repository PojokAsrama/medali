import { and, asc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { holdStudentKeys } from "@/db/companion-duty";
import type { Database } from "@/db/connect";
import { isDay } from "@/db/is-day";
import { isUuid } from "@/db/is-uuid";
import {
  dormCompanions,
  dormKapingDayTeams,
  dormKapingMemberships,
  students,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { DormId } from "@/dorms/dorms";
import type { Parsed } from "@/parsed";
import {
  choiceKey,
  isKapingTeam,
  type KapingChoice,
  NO_TEAM,
  parseChoice,
  parseKapingStart,
  seenKey,
} from "./kaping-input";
import {
  KAPING_DAY_BAD,
  KAPING_DAY_CHANGED,
  KAPING_NOT_ALLOWED,
  KAPING_NOT_UNDERSTOOD,
  KAPING_NOTHING_CHANGED,
  KAPING_TEAMS_CHANGED,
} from "./kaping-messages";
import {
  type KapingTeam,
  type Membership,
  patternTeam,
} from "./kaping-pattern";

type Manager = Pick<Account, "id" | "roles">;

const memberships = dormKapingMemberships;
const dayTeams = dormKapingDayTeams;

/** A student who is or was Kaping, with every team they have or had. */
export interface KapingMember {
  studentId: string;
  name: string;
  nim: string;
  dorm: DormId;
  isActive: boolean;
  /** The earliest start first. */
  memberships: Membership[];
}

/** Every kakak pendamping with the teams in force, by name. */
export async function readKapingMembers(db: Database): Promise<KapingMember[]> {
  const rows = await db
    .select({
      studentId: students.id,
      name: students.name,
      nim: students.nim,
      dorm: dormCompanions.dorm,
      isActive: dormCompanions.isActive,
      startsOn: memberships.startsOn,
      group: memberships.group,
      weekdays: memberships.weekdays,
    })
    .from(dormCompanions)
    .innerJoin(students, eq(students.id, dormCompanions.studentId))
    .leftJoin(
      memberships,
      and(
        eq(memberships.studentId, students.id),
        isNull(memberships.replacedAt),
      ),
    )
    .orderBy(asc(students.name), asc(students.nim), asc(memberships.startsOn));
  const members = new Map<string, KapingMember>();
  for (const { startsOn, group, weekdays, ...student } of rows) {
    const member = members.get(student.studentId) ?? {
      ...student,
      memberships: [],
    };
    if (startsOn !== null) {
      member.memberships.push({ startsOn, group, weekdays: weekdays ?? [] });
    }
    members.set(student.studentId, member);
  }
  return [...members.values()];
}

/** The teams staff gave to single days, from one day to another. */
export async function readDayTeams(
  db: Database,
  from: string,
  to: string,
): Promise<Map<string, KapingTeam>> {
  const rows = await db
    .select({ day: dayTeams.day, team: dayTeams.team })
    .from(dayTeams)
    .where(
      and(
        sql`${dayTeams.day} between ${from} and ${to}`,
        isNull(dayTeams.removedAt),
      ),
    );
  return new Map(
    rows.flatMap(({ day, team }) => (team === "ki" ? [] : [[day, team]])),
  );
}

/** One row of "Atur tim" as sent, not trusted. */
export interface SentKaping {
  studentId: string;
  /** The last team the screen showed, as `seenKey` writes it. */
  seen: string;
  group: string;
  weekdays: string[];
  /** Whether that team, yet to start, is to start on the day chosen now. */
  move: boolean;
}

export interface SentKapingTeams {
  startsOn: string;
  rows: SentKaping[];
}

interface ChangedRow {
  studentId: string;
  seen: string;
  choice: KapingChoice;
  move: boolean;
}

/** The rows to move, or whose choice is not what the screen showed. */
function changedRows(sent: readonly SentKaping[]): Parsed<ChangedRow[]> {
  const rows = new Map<string, ChangedRow>();
  for (const { studentId, seen, group, weekdays, move } of sent) {
    const choice = parseChoice(group, weekdays);
    if (choice === null || !isUuid(studentId) || rows.has(studentId)) {
      return KAPING_NOT_UNDERSTOOD;
    }
    if (!choice.ok) return choice;
    rows.set(studentId, { studentId, seen, choice: choice.value, move });
  }
  const changed = [...rows.values()].filter(({ choice, seen, move }) => {
    const shown = seen.slice(seen.indexOf(" ") + 1);
    return move || choiceKey(choice) !== shown;
  });
  if (changed.length === 0) return KAPING_NOTHING_CHANGED;
  return { ok: true, value: changed };
}

/**
 * The teams in force of the students, the latest start last, or null when
 * one of them is no active kakak pendamping. Holds their rows, so a duty
 * that ends at the same moment waits, or is seen here.
 */
async function holdMemberships(tx: Database, studentIds: string[]) {
  await holdStudentKeys(tx, studentIds);
  const active = await tx
    .select({ studentId: dormCompanions.studentId })
    .from(dormCompanions)
    .where(
      and(
        inArray(dormCompanions.studentId, studentIds),
        eq(dormCompanions.isActive, true),
      ),
    )
    .orderBy(asc(dormCompanions.studentId))
    .for("update");
  if (active.length !== studentIds.length) return null;
  const rows = await tx
    .select()
    .from(memberships)
    .where(
      and(
        inArray(memberships.studentId, studentIds),
        isNull(memberships.replacedAt),
      ),
    )
    .orderBy(asc(memberships.startsOn));
  return Map.groupBy(rows, (row) => row.studentId);
}

type KeptMembership = typeof memberships.$inferSelect;

/** The last of the teams kept, or undefined for none. */
function lastOf(rows: readonly KeptMembership[]): Membership | undefined {
  const last = rows.at(-1);
  return last && { ...last, weekdays: last.weekdays ?? [] };
}

/** The ids of the teams yet to start that are moved to another day. */
function movedIds(
  changed: readonly ChangedRow[],
  held: ReadonlyMap<string, KeptMembership[]>,
  today: string,
): string[] {
  return changed.flatMap(({ studentId, move }) => {
    const last = held.get(studentId)?.at(-1);
    return move && last && last.startsOn > today ? [last.id] : [];
  });
}

/**
 * "Simpan tim": the teams chosen, from a day on, for the rows that were
 * changed. All of it or nothing: refused when one of them has another
 * team by now than the screen showed, or is no longer active. What was
 * planned for them from that day on is replaced.
 */
export async function saveKapingTeams(
  db: Database,
  actor: Manager,
  sent: SentKapingTeams,
  today: string = campusDay(),
): Promise<Parsed<{ count: number; startsOn: string }>> {
  if (!may(actor.roles, "manage_kaping_schedule")) return KAPING_NOT_ALLOWED;
  const start = parseKapingStart(sent.startsOn, today);
  if (!start.ok) return start;
  const changed = changedRows(sent.rows);
  if (!changed.ok) return changed;
  const startsOn = start.value;
  const studentIds = changed.value.map(({ studentId }) => studentId);

  return db.transaction(async (tx) => {
    const held = await holdMemberships(tx, studentIds);
    const isSame = changed.value.every(
      ({ studentId, seen }) =>
        held !== null && seenKey(lastOf(held.get(studentId) ?? [])) === seen,
    );
    if (held === null || !isSame) return KAPING_TEAMS_CHANGED;
    const moved = movedIds(changed.value, held, today);
    await tx
      .update(memberships)
      .set({ replacedBy: actor.id, replacedAt: WRITTEN_NOW })
      .where(
        and(
          inArray(memberships.studentId, studentIds),
          isNull(memberships.replacedAt),
          or(
            gte(memberships.startsOn, startsOn),
            inArray(memberships.id, moved),
          ),
        ),
      );
    // Who has the chosen team just before the start goes on with it.
    const added = changed.value.filter(({ studentId, choice }) => {
      const before = (held.get(studentId) ?? []).filter(
        (row) => row.startsOn < startsOn && !moved.includes(row.id),
      );
      return choiceKey(lastOf(before) ?? NO_TEAM) !== choiceKey(choice);
    });
    if (added.length > 0) {
      await tx.insert(memberships).values(
        added.map(({ studentId, choice }) => ({
          studentId,
          startsOn,
          group: choice.group,
          weekdays: choice.group === "ki" ? choice.weekdays : null,
          setBy: actor.id,
        })),
      );
    }
    return { ok: true, value: { count: changed.value.length, startsOn } };
  });
}

/** "Ganti tim" of one day as sent, not trusted. */
export interface SentDayTeam {
  day: string;
  /** The team the screen showed. */
  seen: string;
  team: string;
}

/**
 * Gives one day, today or later, another team. The team of the pattern
 * puts the day back. Refused when the day has another team by now than
 * the screen showed.
 */
export async function setDayTeam(
  db: Database,
  actor: Manager,
  { day, seen, team }: SentDayTeam,
  today: string = campusDay(),
): Promise<Parsed<null>> {
  if (!may(actor.roles, "manage_kaping_schedule")) return KAPING_NOT_ALLOWED;
  if (!isDay(day) || day < today) return KAPING_DAY_BAD;
  if (!isKapingTeam(team)) return KAPING_NOT_UNDERSTOOD;
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('dorm_kaping_day_team'), hashtext(${day}))`,
    );
    const given = await readDayTeams(tx, day, day);
    if ((given.get(day) ?? patternTeam(day)) !== seen) {
      return KAPING_DAY_CHANGED;
    }
    await tx
      .update(dayTeams)
      .set({ removedBy: actor.id, removedAt: WRITTEN_NOW })
      .where(and(eq(dayTeams.day, day), isNull(dayTeams.removedAt)));
    if (team !== patternTeam(day)) {
      await tx.insert(dayTeams).values({ day, team, setBy: actor.id });
    }
    return { ok: true, value: null };
  });
}
