import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormGuards, students } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import { readDormDay } from "@/dorms/dorm-day";
import { COMMANDER_DORMS, commanderDormOf } from "@/dorms/floor-commanders";
import { dormInSql } from "@/dorms/resident-condition";
import type { Parsed } from "@/parsed";
import { searchText } from "@/ui/search-text";
import { matchesSearch } from "./room-list";
import { readStudentDorm } from "./student-dorm";

export const NOT_APPOINTER = {
  ok: false,
  error: "Anda tidak dapat menunjuk Jaga asrama.",
} as const;
export const NOT_GUARD_RESIDENT = {
  ok: false,
  error: "Pilih penghuni Cipta Bakti atau Dana Rakca.",
} as const;
export const PAST_GUARD = {
  ok: false,
  error: "Jaga tanggal yang sudah lewat tidak dapat diubah.",
} as const;
export const GUARD_CHANGED = {
  ok: false,
  error: "Jaga tanggal ini baru saja berubah. Muat ulang.",
} as const;

/** How many residents one search offers. */
const PICKS_SHOWN = 10;

const guards = dormGuards;
const PERSON = { id: students.id, name: students.name, nim: students.nim };

export interface GuardPerson {
  id: string;
  name: string;
  nim: string;
}

/** Whether the student lives in a dorm that has a Jaga asrama on the date. */
export async function isGuardResident(
  db: Database,
  studentId: string,
  day: string,
): Promise<boolean> {
  const dorm = await readStudentDorm(db, studentId, day);
  return dorm !== null && commanderDormOf(dorm) !== null;
}

/** The Jaga asrama appointed for a date, or null. */
export async function readGuard(
  db: Database,
  day: string,
): Promise<GuardPerson | null> {
  const [guard] = await db
    .select(PERSON)
    .from(guards)
    .innerJoin(students, eq(students.id, guards.studentId))
    .where(and(eq(guards.day, day), isNull(guards.removedAt)))
    .limit(1);
  return guard ?? null;
}

/**
 * Keeps the student as the Jaga of the date, unless someone else was kept
 * in the meantime. False then.
 */
export async function addGuard(
  db: Database,
  actorId: string,
  day: string,
  studentId: string,
): Promise<boolean> {
  const added = await db
    .insert(guards)
    .values({ day, studentId, addedBy: actorId, addedAt: WRITTEN_NOW })
    .onConflictDoNothing()
    .returning({ id: guards.id });
  return added.length > 0;
}

/** "Tunjuk": the Jaga of today or a later date; the one before is kept as replaced. */
export async function appointGuard(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  { day, studentId }: { day: string; studentId: string },
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!may(actor.roles, "appoint_dorm_guard")) return NOT_APPOINTER;
  if (day < campusDay(moment)) return PAST_GUARD;
  if (!(await isGuardResident(db, studentId, day))) return NOT_GUARD_RESIDENT;
  return db.transaction(async (tx) => {
    if ((await readGuard(tx, day))?.id === studentId) {
      return { ok: true, value: null } as const;
    }
    await tx
      .update(guards)
      .set({ removedBy: actor.id, removedAt: WRITTEN_NOW })
      .where(and(eq(guards.day, day), isNull(guards.removedAt)));
    const isAdded = await addGuard(tx, actor.id, day, studentId);
    return isAdded ? ({ ok: true, value: null } as const) : GUARD_CHANGED;
  });
}

/**
 * The residents of Cipta Bakti and Dana Rakca on the date whose name or
 * NIM holds the text, 10 at most. `query` comes from outside.
 */
export async function searchGuardCandidates(
  db: Database,
  query: unknown,
  day: string,
): Promise<GuardPerson[]> {
  const text = typeof query === "string" ? searchText(query) : null;
  if (text === null) return [];
  const dorm = dormInSql(await readDormDay(db, day));
  return db
    .select(PERSON)
    .from(students)
    .where(and(inArray(dorm, [...COMMANDER_DORMS]), matchesSearch(text)))
    .orderBy(asc(students.name), asc(students.nim))
    .limit(PICKS_SHOWN);
}
