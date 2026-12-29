import { and, eq, gte, isNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormMealDuties, dormMealStaff } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import { COMMANDER_DORMS, type CommanderDorm } from "@/dorms/floor-commanders";
import type { Parsed } from "@/parsed";
import { readStudentDorm } from "./student-dorm";
import {
  dayBefore,
  NOT_STAFF,
  NOTHING_TO_COPY,
  PAST_DUTY,
} from "./worship-officers";

export const NOT_MEAL_MANAGER = {
  ok: false,
  error: "Anda tidak mengatur petugas Konsumsi.",
} as const;
export const NOT_A_RESIDENT = {
  ok: false,
  error: "Pilih penghuni Dana Rakca atau Cipta Bakti.",
} as const;

type Manager = Pick<Account, "id" | "roles">;

const staff = dormMealStaff;
const duties = dormMealDuties;

export interface MealDutyChoice {
  studentId: string;
  day: string;
}

function manages(actor: Manager): boolean {
  return may(actor.roles, "manage_meal_officers");
}

/** The dorm with floors the student lives in on the day, or null. */
export async function readOfficerDorm(
  db: Database,
  studentId: string | null,
  day: string,
): Promise<CommanderDorm | null> {
  if (studentId === null) return null;
  const dorm = await readStudentDorm(db, studentId, day);
  return COMMANDER_DORMS.find((each) => each === dorm) ?? null;
}

function activeStaff(studentId: string) {
  return and(eq(staff.studentId, studentId), isNull(staff.removedAt));
}

function activeDuty(studentId: string, day: string) {
  return and(
    eq(duties.studentId, studentId),
    eq(duties.day, day),
    isNull(duties.removedAt),
  );
}

/** "Tambah staf", of any Agama. One already on the list stays as they are. */
export async function addMealStaff(
  db: Database,
  actor: Manager,
  studentId: string,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor)) return NOT_MEAL_MANAGER;
  const dorm = await readOfficerDorm(db, studentId, campusDay(moment));
  if (dorm === null) return NOT_A_RESIDENT;
  await db
    .insert(staff)
    .values({ studentId, addedBy: actor.id, addedAt: WRITTEN_NOW })
    .onConflictDoNothing();
  return { ok: true, value: null };
}

/**
 * "Keluarkan": off the staff list, with their duties from today on removed.
 * Duties of days gone by stay.
 */
export async function removeMealStaff(
  db: Database,
  actor: Manager,
  studentId: string,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor)) return NOT_MEAL_MANAGER;
  const removed = { removedBy: actor.id, removedAt: WRITTEN_NOW };
  await db.transaction(async (tx) => {
    // First, so a duty added at the same time waits and then finds no staff.
    await tx.update(staff).set(removed).where(activeStaff(studentId));
    await tx
      .update(duties)
      .set(removed)
      .where(
        and(
          eq(duties.studentId, studentId),
          gte(duties.day, campusDay(moment)),
          isNull(duties.removedAt),
        ),
      );
  });
  return { ok: true, value: null };
}

/** Puts one of the staff on duty, inside a transaction; false when refused. */
async function putOnDuty(
  tx: Database,
  actor: Manager,
  duty: MealDutyChoice,
): Promise<boolean> {
  const [onList] = await tx
    .select({ id: staff.id })
    .from(staff)
    .where(activeStaff(duty.studentId))
    .for("update");
  if (!onList) return false;
  const dorm = await readOfficerDorm(tx, duty.studentId, duty.day);
  if (dorm === null) return false;
  await tx
    .insert(duties)
    .values({ ...duty, addedBy: actor.id, addedAt: WRITTEN_NOW })
    .onConflictDoNothing();
  return true;
}

/** Schedules one of the staff on today or a later date. */
export async function addMealDuty(
  db: Database,
  actor: Manager,
  duty: MealDutyChoice,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor)) return NOT_MEAL_MANAGER;
  if (duty.day < campusDay(moment)) return PAST_DUTY;
  const isPut = await db.transaction((tx) => putOnDuty(tx, actor, duty));
  return isPut ? { ok: true, value: null } : NOT_STAFF;
}

/** Takes one off the duty of today or a later date. */
export async function removeMealDuty(
  db: Database,
  actor: Manager,
  duty: MealDutyChoice,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor)) return NOT_MEAL_MANAGER;
  if (duty.day < campusDay(moment)) return PAST_DUTY;
  await db
    .update(duties)
    .set({ removedBy: actor.id, removedAt: WRITTEN_NOW })
    .where(activeDuty(duty.studentId, duty.day));
  return { ok: true, value: null };
}

/** The students on duty on a date. */
export async function readMealDutyStudents(
  db: Database,
  day: string,
): Promise<string[]> {
  const rows = await db
    .select({ studentId: duties.studentId })
    .from(duties)
    .where(and(eq(duties.day, day), isNull(duties.removedAt)));
  return rows.map((row) => row.studentId);
}

/**
 * "Salin hari sebelumnya": adds to the date those on duty the day before who
 * may still be put on duty. Refused when there is none to copy.
 */
export async function copyMealDuties(
  db: Database,
  actor: Manager,
  day: string,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor)) return NOT_MEAL_MANAGER;
  if (day < campusDay(moment)) return PAST_DUTY;
  const copied = await db.transaction(async (tx) => {
    let count = 0;
    for (const studentId of await readMealDutyStudents(tx, dayBefore(day))) {
      if (await putOnDuty(tx, actor, { day, studentId })) count += 1;
    }
    return count;
  });
  return copied > 0 ? { ok: true, value: null } : NOTHING_TO_COPY;
}
