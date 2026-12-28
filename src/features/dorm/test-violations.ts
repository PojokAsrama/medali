import { asc, eq } from "drizzle-orm";
import type { AccountForAccess } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  accounts,
  dormViolationAppeals,
  dormViolationChanges,
  dormViolations,
  dormViolationTypes,
} from "@/db/schema";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import type { SentViolationRow, SentViolations } from "./violation-input";

/** Made-up residents and BAM members for the checks of dorm violations. */

export interface ViolationSetting {
  /** Reguler women of the year's angkatan, who live in Cipta Bakti. */
  residents: string[];
  /** A Reguler man of that angkatan, who lives in Dana Rakca. */
  otherDorm: string;
  /** A student in Pematangan, of an angkatan five years before, who lives in no dorm. */
  outsider: string;
  /** A type of the starting list of "Jenis pelanggaran", of 1 point. */
  typeId: string;
}

/** The type of the starting list the checks record with, of 1 point. */
export const TEST_TYPE_NAME = "Terlambat apel dan/atau pengecekan";

/** The key of a type of the starting list, which every database has. */
export async function startingTypeId(
  db: Database,
  name: string = TEST_TYPE_NAME,
): Promise<string> {
  const [type] = await db
    .select({ id: dormViolationTypes.id })
    .from(dormViolationTypes)
    .where(eq(dormViolationTypes.name, name));
  if (!type) throw new Error("The starting list has no such type.");
  return type.id;
}

/**
 * A type of the check's own, on, for a check that switches it off or
 * changes it: no other check waits for it. Gives back its key.
 */
export async function addTestType(
  db: Database,
  name: string,
  points: number,
): Promise<string> {
  const [added] = await db
    .insert(dormViolationTypes)
    .values({
      code: `x${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
      name,
      points,
      level: "light",
      followUp: "tks",
    })
    .returning({ id: dormViolationTypes.id });
  if (!added) throw new Error("The type was not added.");
  return added.id;
}

/**
 * The odd period of a year far from those of other files, and students
 * of a program of the file's own. `nims` are 5 NIMs of the file's block.
 */
export async function addViolationSetting(
  db: Database,
  year: number,
  program: string,
  nims: [string, string, string, string, string],
): Promise<ViolationSetting> {
  await db.insert(academicPeriods).values({
    startYear: year,
    term: "odd",
    startsOn: `${year}-08-01`,
    endsOn: `${year + 1}-01-31`,
  });
  const programId = await addTestProgram(db, program);
  const [first, second, third, man, old] = nims;
  const resident = (nim: string, name: string) =>
    addTestStudent(db, programId, { nim, name, cohortYear: year });
  return {
    residents: [
      await resident(first, "Ani Uji Pelanggaran"),
      await resident(second, "Bea Uji Pelanggaran"),
      await resident(third, "Cici Uji Pelanggaran"),
    ],
    otherDorm: await addTestStudent(db, programId, {
      nim: man,
      name: "Dodi Uji Pelanggaran",
      cohortYear: year,
      sex: "male",
    }),
    outsider: await addTestStudent(db, programId, {
      nim: old,
      name: "Euis Uji Pelanggaran",
      cohortYear: year - 5,
      semester: 7,
      stage: 4,
    }),
    typeId: await startingTypeId(db),
  };
}

/** An account with roles, of a student when one is given. */
export async function addViolationActor(
  db: Database,
  name: string,
  roles: RoleId[],
  studentId: string | null = null,
): Promise<AccountForAccess> {
  const [account] = await db
    .insert(accounts)
    .values({ name, studentId })
    .returning();
  if (!account) throw new Error("The account was not added.");
  return { id: account.id, roles, studyProgramId: null, studentId };
}

/** A row of the list with nothing wrong in it, of a type of the list. */
export function sentRow(
  studentId: string,
  typeId: string,
  more: Partial<SentViolationRow> = {},
): SentViolationRow {
  return {
    studentId,
    typeId,
    punishment: "warning",
    otherPunishment: "",
    ...more,
  };
}

/** A list of a day, announced at 21:00 that day. */
export function sentList(
  day: string,
  rows: SentViolationRow[],
  more: Partial<SentViolations> = {},
): SentViolations {
  return { day, announceDay: day, announceTime: "21:00", rows, ...more };
}

/** The violations kept under a key, the earliest entered first. */
export function violationsUnder(db: Database, key: string) {
  return db
    .select()
    .from(dormViolations)
    .where(eq(dormViolations.batchId, key))
    .orderBy(asc(dormViolations.enteredAt));
}

/**
 * A violation of a resident of Cipta Bakti on a day, added straight to
 * the table, announced at 21:00 that day. Gives back its key.
 */
export async function addTestViolation(
  db: Database,
  studentId: string,
  byId: string,
  day: string,
  more: Partial<typeof dormViolations.$inferInsert> = {},
): Promise<string> {
  const [added] = await db
    .insert(dormViolations)
    .values({
      batchId: crypto.randomUUID(),
      studentId,
      dorm: "cipta_bakti",
      day,
      reason: "Terlambat apel pagi",
      punishment: "warning",
      announcedAt: new Date(`${day}T21:00:00+07:00`),
      enteredBy: byId,
      enteredAt: new Date(`${day}T20:00:00+07:00`),
      ...more,
    })
    .returning({ id: dormViolations.id });
  if (!added) throw new Error("The violation was not added.");
  return added.id;
}

/**
 * An appeal of a violation, added straight to the table, waiting, sent
 * when `more` says or else at the moment it is added. Gives back its key.
 */
export async function addTestAppeal(
  db: Database,
  violationId: string,
  more: Partial<typeof dormViolationAppeals.$inferInsert> = {},
): Promise<string> {
  const [added] = await db
    .insert(dormViolationAppeals)
    .values({
      violationId,
      reason: "Saya sedang izin resmi pada jam tersebut.",
      sentAt: new Date(),
      ...more,
    })
    .returning({ id: dormViolationAppeals.id });
  if (!added) throw new Error("The appeal was not added.");
  return added.id;
}

/** The log lines of a violation, the earliest first. */
export function linesOf(db: Database, violationId: string) {
  return db
    .select()
    .from(dormViolationChanges)
    .where(eq(dormViolationChanges.violationId, violationId))
    .orderBy(asc(dormViolationChanges.changedAt));
}
