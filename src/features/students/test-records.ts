import type { RoleId } from "@/auth/role-ids";
import type { Scores } from "@/character-scores/assessment-score";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  accountRoles,
  accounts,
  characterAssessments,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroups,
  students,
  studyPrograms,
} from "@/db/schema";

/** Made-up records for the checks of this area. */

export interface TestActor {
  id: string;
  roles: RoleId[];
}

export async function addTestActor(
  db: Database,
  name: string,
  roles: RoleId[],
): Promise<TestActor> {
  const [account] = await db.insert(accounts).values({ name }).returning();
  if (!account) throw new Error("The account was not added.");
  await db
    .insert(accountRoles)
    .values(roles.map((role) => ({ accountId: account.id, role })));
  return { id: account.id, roles };
}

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

type TestStudent = Pick<typeof students.$inferInsert, "nim" | "name"> &
  Partial<typeof students.$inferInsert>;

export async function addTestStudent(
  db: Database,
  studyProgramId: number,
  student: TestStudent,
): Promise<string> {
  const [added] = await db
    .insert(students)
    .values({
      studyProgramId,
      entryPath: "regular",
      sex: "female",
      cohortYear: 2026,
      ...student,
    })
    .returning({ id: students.id });
  if (!added) throw new Error("The student was not added.");
  return added.id;
}

export interface TestMentorGroup {
  /** Tells the group from the others of its program studi. */
  number: number;
  memberIds: string[];
  mentorId: string;
  /** The account that held the group before its mentor of today. */
  earlierMentorId?: string;
  /** Angkatan 2026 unless another is given. */
  cohortYear?: number;
  /** Tahapan 1 unless another is given. */
  stage?: number;
  /** The reguler jalur unless another is given. */
  entryPath?: typeof mentorGroups.$inferInsert.entryPath;
}

const TEST_GROUP_STARTS_ON = "2026-09-01";
const TEST_MENTOR_REPLACED_ON = "2026-10-01";

function mentorLinesOf(groupId: string, group: TestMentorGroup) {
  if (group.earlierMentorId === undefined) {
    return [
      { groupId, mentorId: group.mentorId, startsOn: TEST_GROUP_STARTS_ON },
    ];
  }
  return [
    {
      groupId,
      mentorId: group.earlierMentorId,
      startsOn: TEST_GROUP_STARTS_ON,
      endsOn: TEST_MENTOR_REPLACED_ON,
      endReason: "Uji penggantian",
    },
    { groupId, mentorId: group.mentorId, startsOn: TEST_MENTOR_REPLACED_ON },
  ];
}

export async function addTestMentorGroup(
  db: Database,
  studyProgramId: number,
  group: TestMentorGroup,
): Promise<string> {
  const [added] = await db
    .insert(mentorGroups)
    .values({
      stage: group.stage ?? 1,
      studyProgramId,
      cohortYear: group.cohortYear ?? 2026,
      entryPath: group.entryPath ?? "regular",
      number: group.number,
      startsOn: TEST_GROUP_STARTS_ON,
    })
    .returning({ id: mentorGroups.id });
  if (!added) throw new Error("The mentor group was not added.");
  const members = group.memberIds.map((studentId) => ({
    studentId,
    groupId: added.id,
  }));
  if (members.length > 0) await db.insert(mentorGroupMembers).values(members);
  await db.insert(mentorGroupMentors).values(mentorLinesOf(added.id, group));
  return added.id;
}

/** The Ganjil period of a year that a test file keeps as its own. */
export async function addTestPeriod(
  db: Database,
  year: number,
): Promise<string> {
  const [period] = await db
    .insert(academicPeriods)
    .values({
      startYear: year,
      term: "odd",
      startsOn: `${year}-08-01`,
      endsOn: `${year + 1}-01-31`,
    })
    .returning({ id: academicPeriods.id });
  if (!period) throw new Error("The period was not added.");
  return period.id;
}

export interface TestAssessment {
  studentId: string;
  periodId: string;
  enteredAt: Date;
  scores: Scores;
}

/** A character assessment kept as it is, entered by `byId`. */
export async function addTestAssessment(
  db: Database,
  byId: string,
  assessment: TestAssessment,
): Promise<void> {
  const { scores } = assessment;
  await db.insert(characterAssessments).values({
    id: crypto.randomUUID(),
    studentId: assessment.studentId,
    scoreM: scores.M,
    scoreE: scores.E,
    scoreD: scores.D,
    scoreA: scores.A,
    scoreL: scores.L,
    scoreI: scores.I,
    source: "mentor_observation",
    note: "",
    periodId: assessment.periodId,
    enteredBy: byId,
    enteredAt: assessment.enteredAt,
  });
}
