import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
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
import { isOwnRoom } from "./own-record";
import { readLivedInRoom } from "./own-room";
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

export const NOT_ROOMMATE = {
  ok: false,
  error: "Hanya teman sekamar Jaga yang dapat menggantikan.",
} as const;

export const NOT_GUARD_TODAY = {
  ok: false,
  error: "Hanya Jaga asrama hari ini yang dapat menunjuk jaga besok.",
} as const;
export const TOO_EARLY = {
  ok: false,
  error: "Jaga besok baru dapat ditunjuk mulai pukul 21.00 WIB.",
} as const;
export const ALREADY_APPOINTED = {
  ok: false,
  error: "Jaga besok sudah ditunjuk. Muat ulang.",
} as const;

/** From when the Jaga of today picks tomorrow's, in campus time. */
export const PICK_FROM = "21:00";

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

type Resident = Pick<Account, "id" | "roles" | "studentId">;

/** Whether the two students live in one room on the date. */
async function areRoommates(
  db: Database,
  studentId: string,
  otherId: string,
  day: string,
): Promise<boolean> {
  const own = await readLivedInRoom(db, studentId, day);
  const other = await readLivedInRoom(db, otherId, day);
  return other !== null && isOwnRoom(own, other);
}

/** A Jaga of today or tomorrow the account's student may stand in for. */
export interface StandIn {
  day: string;
  name: string;
}

export async function readStandIns(
  db: Database,
  actor: Pick<Account, "roles" | "studentId">,
  moment: Date = new Date(),
): Promise<StandIn[]> {
  const { studentId, roles } = actor;
  if (studentId === null || !may(roles, "stand_dorm_guard")) return [];
  const today = campusDay(moment);
  const standIns: StandIn[] = [];
  for (const day of [today, daysAfter(today, 1)]) {
    const guard = await readGuard(db, day);
    if (guard === null || guard.id === studentId) continue;
    if (!(await areRoommates(db, studentId, guard.id, today))) continue;
    standIns.push({ day, name: guard.name });
  }
  return standIns;
}

/**
 * "Gantikan jaga": a roommate of the Jaga becomes the Jaga of that date.
 * The earlier one is kept as replaced, with who and when.
 */
export async function standInGuard(
  db: Database,
  actor: Resident,
  day: string,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  const { studentId, roles } = actor;
  if (studentId === null || !may(roles, "stand_dorm_guard")) {
    return NOT_ROOMMATE;
  }
  const today = campusDay(moment);
  if (day < today) return PAST_GUARD;
  // Only today and tomorrow, as the screen offers: rooms may change later.
  if (day > daysAfter(today, 1)) return NOT_ROOMMATE;
  const guard = await readGuard(db, day);
  if (guard === null || guard.id === studentId) return NOT_ROOMMATE;
  if (!(await areRoommates(db, studentId, guard.id, today))) {
    return NOT_ROOMMATE;
  }
  if (!(await isGuardResident(db, studentId, day))) return NOT_GUARD_RESIDENT;
  return db.transaction(async (tx) => {
    const replaced = await tx
      .update(guards)
      .set({ removedBy: actor.id, removedAt: WRITTEN_NOW })
      .where(
        and(
          eq(guards.day, day),
          eq(guards.studentId, guard.id),
          isNull(guards.removedAt),
        ),
      )
      .returning({ id: guards.id });
    if (replaced.length === 0) return GUARD_CHANGED;
    const isAdded = await addGuard(tx, actor.id, day, studentId);
    return isAdded ? ({ ok: true, value: null } as const) : GUARD_CHANGED;
  });
}

/** Whether the account's student is the Jaga of the date. */
export async function isGuardOf(
  db: Database,
  account: Pick<Account, "roles" | "studentId">,
  day: string,
): Promise<boolean> {
  const { studentId, roles } = account;
  if (studentId === null || !may(roles, "stand_dorm_guard")) return false;
  if ((await readGuard(db, day))?.id !== studentId) return false;
  return isGuardResident(db, studentId, day);
}

/**
 * Whether the account may pick tomorrow's Jaga now: the Jaga of today,
 * from 21.00 and only while none is appointed.
 */
export async function mayPickTomorrow(
  db: Database,
  actor: Pick<Account, "roles" | "studentId">,
  moment: Date = new Date(),
): Promise<Parsed<string>> {
  const today = campusDay(moment);
  if (!(await isGuardOf(db, actor, today))) return NOT_GUARD_TODAY;
  if (campusTime(moment) < PICK_FROM) return TOO_EARLY;
  const tomorrow = daysAfter(today, 1);
  if ((await readGuard(db, tomorrow)) !== null) return ALREADY_APPOINTED;
  return { ok: true, value: tomorrow };
}

/** The Jaga of today picks tomorrow's. */
export async function pickTomorrowGuard(
  db: Database,
  actor: Resident,
  studentId: string,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  const allowed = await mayPickTomorrow(db, actor, moment);
  if (!allowed.ok) return allowed;
  const tomorrow = allowed.value;
  if (!(await isGuardResident(db, studentId, tomorrow))) {
    return NOT_GUARD_RESIDENT;
  }
  // One appointed in the meantime stays: the insert then adds nothing.
  const isAdded = await addGuard(db, actor.id, tomorrow, studentId);
  return isAdded ? { ok: true, value: null } : ALREADY_APPOINTED;
}
