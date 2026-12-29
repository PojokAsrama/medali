import { and, eq, gte, isNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { officerGroupsOf } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormWorshipDuties, dormWorshipStaff, students } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import {
  WORSHIP_GROUP_RELIGIONS,
  type WorshipGroup,
} from "@/dorms/worship-groups";
import type { Parsed } from "@/parsed";
import { readStudentDorm } from "./student-dorm";

export const NOT_OFFICER_MANAGER = {
  ok: false,
  error: "Anda tidak mengatur petugas kelompok ini.",
} as const;
export const NOT_OF_GROUP = {
  ok: false,
  error: "Pilih penghuni asrama yang seagama dengan kelompok ini.",
} as const;
export const NOT_STAFF = {
  ok: false,
  error: "Orang ini tidak ada di daftar staf.",
} as const;
export const NOTHING_TO_COPY = {
  ok: false,
  error: "Tidak ada petugas hari sebelumnya yang dapat disalin.",
} as const;
export const PAST_DUTY = {
  ok: false,
  error: "Jadwal tanggal yang sudah lewat tidak dapat diubah.",
} as const;

type Manager = Pick<Account, "id" | "roles">;

const staff = dormWorshipStaff;
const duties = dormWorshipDuties;

export interface OfficerChoice {
  group: WorshipGroup;
  studentId: string;
}

export type DutyChoice = OfficerChoice & { day: string };

function manages(actor: Manager, group: WorshipGroup): boolean {
  return officerGroupsOf(actor.roles).includes(group);
}

/** Whether the student is of a religion of the group and lives in a dorm. */
export async function isResidentOfGroup(
  db: Database,
  { group, studentId }: OfficerChoice,
  day: string,
): Promise<boolean> {
  const [student] = await db
    .select({ religion: students.religion })
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1);
  const religion = student?.religion ?? null;
  if (religion === null) return false;
  if (!WORSHIP_GROUP_RELIGIONS[group].includes(religion)) return false;
  return (await readStudentDorm(db, studentId, day)) !== null;
}

function activeStaff({ group, studentId }: OfficerChoice) {
  return and(
    eq(staff.group, group),
    eq(staff.studentId, studentId),
    isNull(staff.removedAt),
  );
}

/** "Tambah staf". One already on the list stays as they are. */
export async function addWorshipStaff(
  db: Database,
  actor: Manager,
  choice: OfficerChoice,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor, choice.group)) return NOT_OFFICER_MANAGER;
  if (!(await isResidentOfGroup(db, choice, campusDay(moment)))) {
    return NOT_OF_GROUP;
  }
  await db
    .insert(staff)
    .values({ ...choice, addedBy: actor.id, addedAt: WRITTEN_NOW })
    .onConflictDoNothing();
  return { ok: true, value: null };
}

/**
 * "Keluarkan": off the staff list, with their duties from today on removed.
 * Duties of days gone by stay.
 */
export async function removeWorshipStaff(
  db: Database,
  actor: Manager,
  choice: OfficerChoice,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor, choice.group)) return NOT_OFFICER_MANAGER;
  const removed = { removedBy: actor.id, removedAt: WRITTEN_NOW };
  await db.transaction(async (tx) => {
    // First, so a duty added at the same time waits and then finds no staff.
    await tx.update(staff).set(removed).where(activeStaff(choice));
    await tx
      .update(duties)
      .set(removed)
      .where(
        and(
          eq(duties.group, choice.group),
          eq(duties.studentId, choice.studentId),
          gte(duties.day, campusDay(moment)),
          isNull(duties.removedAt),
        ),
      );
  });
  return { ok: true, value: null };
}

/**
 * Puts one of the staff on duty, inside a transaction. False for one not on
 * the staff list, or no longer a resident of the group.
 */
async function putOnDuty(
  tx: Database,
  actor: Manager,
  duty: DutyChoice,
): Promise<boolean> {
  const [onList] = await tx
    .select({ id: staff.id })
    .from(staff)
    .where(activeStaff(duty))
    .for("update");
  if (!onList) return false;
  if (!(await isResidentOfGroup(tx, duty, duty.day))) return false;
  await tx
    .insert(duties)
    .values({ ...duty, addedBy: actor.id, addedAt: WRITTEN_NOW })
    .onConflictDoNothing();
  return true;
}

/** Schedules one of the staff on today or a later date. */
export async function addWorshipDuty(
  db: Database,
  actor: Manager,
  duty: DutyChoice,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor, duty.group)) return NOT_OFFICER_MANAGER;
  if (duty.day < campusDay(moment)) return PAST_DUTY;
  const isPut = await db.transaction((tx) => putOnDuty(tx, actor, duty));
  return isPut ? { ok: true, value: null } : NOT_STAFF;
}

/** Takes one off the duty of today or a later date. */
export async function removeWorshipDuty(
  db: Database,
  actor: Manager,
  duty: DutyChoice,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor, duty.group)) return NOT_OFFICER_MANAGER;
  if (duty.day < campusDay(moment)) return PAST_DUTY;
  await db
    .update(duties)
    .set({ removedBy: actor.id, removedAt: WRITTEN_NOW })
    .where(
      and(
        eq(duties.group, duty.group),
        eq(duties.day, duty.day),
        eq(duties.studentId, duty.studentId),
        isNull(duties.removedAt),
      ),
    );
  return { ok: true, value: null };
}

/** The students of the group on duty on a date. */
export async function readDutyStudents(
  db: Database,
  group: WorshipGroup,
  day: string,
): Promise<string[]> {
  const rows = await db
    .select({ studentId: duties.studentId })
    .from(duties)
    .where(
      and(
        eq(duties.group, group),
        eq(duties.day, day),
        isNull(duties.removedAt),
      ),
    );
  return rows.map((row) => row.studentId);
}

export function dayBefore(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/**
 * "Salin hari sebelumnya": adds to the date those on duty the day before who
 * may still be put on duty. Those already on the date stay. Refused when
 * there is none to copy.
 */
export async function copyWorshipDuties(
  db: Database,
  actor: Manager,
  { group, day }: { group: WorshipGroup; day: string },
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!manages(actor, group)) return NOT_OFFICER_MANAGER;
  if (day < campusDay(moment)) return PAST_DUTY;
  const copied = await db.transaction(async (tx) => {
    let count = 0;
    const before = await readDutyStudents(tx, group, dayBefore(day));
    for (const studentId of before) {
      if (await putOnDuty(tx, actor, { group, day, studentId })) count += 1;
    }
    return count;
  });
  return copied > 0 ? { ok: true, value: null } : NOTHING_TO_COPY;
}
