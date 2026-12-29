import { and, eq } from "drizzle-orm";
import type { RowLimit } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  accountRoles,
  accounts,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroups,
  students,
  studyPrograms,
} from "@/db/schema";

import type { AssignmentKey } from "./assignment-key";

/**
 * Made-up records for the checks of this area. Each file of checks uses
 * an angkatan, a Tahun akademik, a program name and NIMs of its own: the
 * database makes two checks that add the same one wait for each other.
 */

export const TEST_STARTS_ON = "2041-09-01";

export function onlyProgram(id: number): RowLimit {
  return { kind: "some", studyProgramIds: [id], menteesOf: [], studentIds: [] };
}

/**
 * The odd academic period of a year, added when it is not there yet. The
 * year must be one its file of checks names as its own.
 */
export async function addTestPeriod(
  db: Database,
  startYear: number,
): Promise<string> {
  const ofYear = and(
    eq(academicPeriods.startYear, startYear),
    eq(academicPeriods.term, "odd"),
  );
  const [kept] = await db.select().from(academicPeriods).where(ofYear);
  if (kept) return kept.id;
  const [added] = await db
    .insert(academicPeriods)
    .values({
      startYear,
      term: "odd",
      startsOn: `${startYear}-08-01`,
      endsOn: `${startYear}-12-31`,
    })
    .returning({ id: academicPeriods.id });
  if (!added) throw new Error("The period was not added.");
  return added.id;
}

/** The penetapan of a Tahapan, Penanaman when none is given, in the odd period of a year. */
export async function addTestKey(
  db: Database,
  periodYear: number,
  stage = 1,
): Promise<AssignmentKey> {
  return { stage, periodId: await addTestPeriod(db, periodYear), round: 0 };
}

/** A study program whose name is also its code. */
export async function addTestProgram(
  db: Database,
  name: string,
): Promise<number> {
  const [program] = await db
    .insert(studyPrograms)
    .values({ name, code: name })
    .returning();
  if (!program) throw new Error("The study program was not added.");
  return program.id;
}

export interface TestActor {
  id: string;
  roles: RoleId[];
}

/** A staff account with these roles, as the one who sends a save. */
export async function addTestActor(
  db: Database,
  roles: RoleId[],
  name = "Akun Uji Penetapan",
): Promise<TestActor> {
  const [account] = await db
    .insert(accounts)
    .values({ name })
    .returning({ id: accounts.id });
  if (!account) throw new Error("The account was not added.");
  await db
    .insert(accountRoles)
    .values(roles.map((role) => ({ accountId: account.id, role })));
  return { id: account.id, roles };
}

type TestMentor = Pick<typeof accounts.$inferInsert, "name"> &
  Partial<typeof accounts.$inferInsert>;

/** A staff account with the Pengasuh role. */
export async function addTestMentor(
  db: Database,
  mentor: TestMentor,
): Promise<string> {
  const [account] = await db
    .insert(accounts)
    .values(mentor)
    .returning({ id: accounts.id });
  if (!account) throw new Error("The mentor was not added.");
  await db
    .insert(accountRoles)
    .values({ accountId: account.id, role: "mentor" });
  return account.id;
}

type TestStudent = Partial<typeof students.$inferInsert>;

/**
 * This many Aktif students of one program, with NIMs that follow each
 * other from the first one given. Every second one is a putra.
 */
export async function addTestStudents(
  db: Database,
  studyProgramId: number,
  count: number,
  firstNim: number,
  more: TestStudent = {},
): Promise<string[]> {
  if (count === 0) return [];
  const rows = Array.from({ length: count }, (_, place) => ({
    nim: String(firstNim + place),
    name: `Mahasiswa Uji ${firstNim + place}`,
    studyProgramId,
    entryPath: "regular" as const,
    sex: place % 2 === 0 ? ("female" as const) : ("male" as const),
    cohortYear: 2041,
    ...more,
  }));
  const added = await db
    .insert(students)
    .values(rows)
    .returning({ id: students.id });
  return added.map((student) => student.id);
}

interface TestLiveGroup {
  /** The angkatan a check adds the group for, as groups before Tahapan kept. */
  cohortYear?: number;
  stage?: number;
  number?: number;
  /** A group whose penetapan was cancelled. */
  isEnded?: boolean;
}

/** A kelompok pengasuhan with no member and no mentor yet. */
export async function addTestLiveGroup(
  db: Database,
  studyProgramId: number,
  {
    cohortYear = 2041,
    stage = 1,
    number = 1,
    isEnded = false,
  }: TestLiveGroup = {},
): Promise<string> {
  const ender = isEnded ? await addTestActor(db, ["head_of_unit"]) : null;
  const [group] = await db
    .insert(mentorGroups)
    .values({
      stage,
      studyProgramId,
      cohortYear,
      entryPath: "regular",
      number,
      startsOn: TEST_STARTS_ON,
      endedAt: ender ? new Date() : null,
      endedBy: ender?.id ?? null,
    })
    .returning({ id: mentorGroups.id });
  if (!group) throw new Error("The mentor group was not added.");
  return group.id;
}

export async function addTestGroupMembers(
  db: Database,
  groupId: string,
  studentIds: string[],
): Promise<void> {
  const members = studentIds.map((studentId) => ({ studentId, groupId }));
  await db.insert(mentorGroupMembers).values(members);
}

/** Makes an account the mentor of today of a group. */
export async function addTestMentorOfToday(
  db: Database,
  groupId: string,
  mentorId: string,
): Promise<void> {
  await db
    .insert(mentorGroupMentors)
    .values({ groupId, mentorId, startsOn: TEST_STARTS_ON });
}
