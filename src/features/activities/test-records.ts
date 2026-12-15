import { asc, gte } from "drizzle-orm";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  accounts,
  activityAttendances,
  activityClarifications,
  activitySchedules,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroups,
  ppksActivities,
  semesterClosings,
  students,
  studyPrograms,
} from "@/db/schema";
import { semesterIn } from "./participants";
import type { SentSchedule } from "./schedule-input";

/**
 * Made-up records for the checks of this area. Each file of checks uses
 * Tahun akademik, a program name and a block of NIMs of its own: the
 * database makes two checks that add the same one wait for each other.
 */

/**
 * A schedule as a form sends it, with nothing wrong in it. Its activity
 * is a key no activity has: a check that saves gives its own.
 */
export const SENT_SCHEDULE: SentSchedule = {
  kind: "ppks",
  activityId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  startsOn: "2120-09-10",
  endsOn: "2120-09-11",
  startTime: "07:30",
  endTime: "11:30",
  uploadCount: "1",
  uploadUnit: "day",
  location: "Aula uji",
  isRequired: true,
  participants: { mode: "", values: [] },
  agreedAttendances: "",
};

/** The key a form made for the schedule it adds. */
export const NEW_SCHEDULE_ID = "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a";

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
  return { id: account.id, roles };
}

type TestActivity = Partial<typeof ppksActivities.$inferInsert>;

/** A stored PPKS activity of semester 3, unless told otherwise. */
export async function addTestActivity(
  db: Database,
  byId: string,
  more: TestActivity = {},
): Promise<string> {
  const [activity] = await db
    .insert(ppksActivities)
    .values({
      semester: 3,
      name: "Kegiatan uji jadwal",
      valueKeys: ["M", "D"],
      indicatorCodes: ["M2", "D2"],
      targetParticipants: 40,
      isRequired: true,
      description: "",
      changedAt: new Date(),
      changedBy: byId,
      ...more,
    })
    .returning({ id: ppksActivities.id });
  if (!activity) throw new Error("The activity was not added.");
  return activity.id;
}

export interface TestPeriods {
  /** Ganjil of the year: 1 August to 31 January. */
  oddId: string;
  /** Genap of the year: 1 March to 31 July, so February is between the two. */
  evenId: string;
}

/** The two periods of a Tahun akademik, with a month between them. */
export async function addTestPeriods(
  db: Database,
  startYear: number,
): Promise<TestPeriods> {
  const [odd, even] = await db
    .insert(academicPeriods)
    .values([
      {
        startYear,
        term: "odd",
        startsOn: `${startYear}-08-01`,
        endsOn: `${startYear + 1}-01-31`,
      },
      {
        startYear,
        term: "even",
        startsOn: `${startYear + 1}-03-01`,
        endsOn: `${startYear + 1}-07-31`,
      },
    ])
    .returning({ id: academicPeriods.id });
  if (!odd || !even) throw new Error("The periods were not added.");
  return { oddId: odd.id, evenId: even.id };
}

type TestSchedule = Pick<
  typeof activitySchedules.$inferInsert,
  "activityId" | "academicPeriodId" | "changedBy" | "startsOn"
> &
  Partial<typeof activitySchedules.$inferInsert>;

/** A stored schedule of one morning, with an upload range of 1 hari. */
export async function addTestSchedule(
  db: Database,
  schedule: TestSchedule,
): Promise<string> {
  const [added] = await db
    .insert(activitySchedules)
    .values({
      endsOn: schedule.startsOn,
      startTime: "07:30",
      endTime: "11:30",
      uploadCount: 1,
      uploadUnit: "day",
      location: "Aula uji",
      isRequired: true,
      changedAt: new Date(),
      ...schedule,
    })
    .returning({ id: activitySchedules.id });
  if (!added) throw new Error("The schedule was not added.");
  return added.id;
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

type TestStudent = Pick<
  typeof students.$inferInsert,
  "nim" | "name" | "cohortYear"
> &
  Partial<typeof students.$inferInsert>;

export async function addTestStudents(
  db: Database,
  studyProgramId: number,
  added: TestStudent[],
): Promise<void> {
  const rows = [];
  for (const student of added) {
    rows.push({
      studyProgramId,
      entryPath: "regular" as const,
      sex: "female" as const,
      ...(await placementOf(db, student.cohortYear)),
      ...student,
    });
  }
  await db.insert(students).values(rows);
}

/** A student as their own account asks: with the role Mahasiswa alone. */
export interface TestStudentAccount extends TestActor {
  studyProgramId: null;
  studentId: string;
}

type Placement = Pick<
  typeof students.$inferInsert,
  "semester" | "stage" | "semesterInStage" | "semesterSetOn"
>;

/**
 * The Semester and Tahapan a made-up student of an angkatan holds, so that
 * on every day of the periods stored by then, from the first one of the
 * angkatan on, they are in the semester of their angkatan: the checks of
 * this area name students by angkatan. Semester 1 when no such period is
 * stored yet.
 */
async function placementOf(
  db: Database,
  cohortYear: number,
): Promise<Placement> {
  const [first] = await db
    .select()
    .from(academicPeriods)
    .where(gte(academicPeriods.startYear, cohortYear))
    .orderBy(asc(academicPeriods.startsOn))
    .limit(1);
  const semester = Math.min((first && semesterIn(cohortYear, first)) ?? 1, 8);
  return {
    semester,
    stage: Math.ceil(semester / 2),
    semesterInStage: semester % 2 === 1 ? 1 : 2,
    semesterSetOn: first?.startsOn ?? `${cohortYear}-08-01`,
  };
}

/** A stored student with the account they sign in with. */
export async function addTestStudentAccount(
  db: Database,
  studyProgramId: number,
  student: TestStudent,
): Promise<TestStudentAccount> {
  const [added] = await db
    .insert(students)
    .values({
      studyProgramId,
      entryPath: "regular",
      sex: "female",
      ...(await placementOf(db, student.cohortYear)),
      ...student,
    })
    .returning({ id: students.id });
  if (!added) throw new Error("The student was not added.");
  const [account] = await db
    .insert(accounts)
    .values({ name: student.name, studentId: added.id })
    .returning({ id: accounts.id });
  if (!account) throw new Error("The account was not added.");
  return {
    id: account.id,
    roles: ["student"],
    studyProgramId: null,
    studentId: added.id,
  };
}

type TestAttendance = Pick<
  typeof activityAttendances.$inferInsert,
  "scheduleId" | "studentId" | "status"
> &
  Partial<typeof activityAttendances.$inferInsert>;

/** When the photos of the checks were sent, and when they were decided. */
export const TEST_SENT_AT = new Date("2150-09-10T03:00:00Z");
export const TEST_DECIDED_AT = new Date("2150-09-11T03:00:00Z");

/**
 * A stored attendance: one that waits has only the time it was sent, and
 * every other one is decided by `byId`.
 */
export async function addTestAttendance(
  db: Database,
  byId: string,
  attendance: TestAttendance,
): Promise<string> {
  const isWaiting = attendance.status === "waiting";
  const [added] = await db
    .insert(activityAttendances)
    .values({
      note: "",
      sentAt: TEST_SENT_AT,
      decidedAt: isWaiting ? null : TEST_DECIDED_AT,
      decidedBy: isWaiting ? null : byId,
      ...attendance,
    })
    .returning({ id: activityAttendances.id });
  if (!added) throw new Error("The attendance was not added.");
  return added.id;
}

type TestClarification = Pick<
  typeof activityClarifications.$inferInsert,
  "scheduleId" | "studentId" | "status"
> &
  Partial<typeof activityClarifications.$inferInsert>;

/**
 * A stored clarification with the facts of a made-up paper: one that
 * waits has only the time it was sent, an accepted one was accepted as
 * present, and every decided one is decided by `byId`.
 */
export async function addTestClarification(
  db: Database,
  byId: string,
  clarification: TestClarification,
): Promise<string> {
  const { status } = clarification;
  const isWaiting = status === "submitted";
  const [added] = await db
    .insert(activityClarifications)
    .values({
      reason: "sick",
      explanation: "Demam sejak malam sebelum kegiatan.",
      fileName: "surat-keterangan.pdf",
      fileContentType: "application/pdf",
      fileSize: 64,
      acceptedAs: status === "accepted" ? "valid" : null,
      note: "",
      sentAt: TEST_SENT_AT,
      decidedAt: isWaiting ? null : TEST_DECIDED_AT,
      decidedBy: isWaiting ? null : byId,
      ...clarification,
    })
    .returning({ id: activityClarifications.id });
  if (!added) throw new Error("The clarification was not added.");
  return added.id;
}

/** Closes a period with "Tutup semester" at a moment, with made-up weights and counts. */
export async function addTestClosing(
  db: Database,
  periodId: string,
  closedBy: string,
  closedAt: Date,
): Promise<void> {
  await db.insert(semesterClosings).values({
    periodId,
    closedBy,
    closedAt,
    attendanceWeight: 25,
    mentoringWeight: 25,
    sikuWeight: 25,
    skpmWeight: 25,
    aFrom: 85,
    bFrom: 70,
    cFrom: 60,
    dFrom: 50,
    passLetter: "B",
    students: 0,
    complete: 0,
    incomplete: 0,
  });
}

export interface TestMentorGroup {
  studyProgramId: number;
  cohortYear: number;
  /** Tells the group from the others of its program studi and angkatan. */
  number: number;
  /** The Pengasuh who holds it today. */
  mentorId: string;
  memberIds: string[];
}

/** A group held by its Pengasuh since the first day of August 2000. */
export async function addTestMentorGroup(
  db: Database,
  group: TestMentorGroup,
): Promise<string> {
  const startsOn = "2000-08-01";
  const [added] = await db
    .insert(mentorGroups)
    .values({
      stage: 1,
      studyProgramId: group.studyProgramId,
      cohortYear: group.cohortYear,
      entryPath: "regular",
      number: group.number,
      startsOn,
    })
    .returning({ id: mentorGroups.id });
  if (!added) throw new Error("The mentor group was not added.");
  await db
    .insert(mentorGroupMentors)
    .values({ groupId: added.id, mentorId: group.mentorId, startsOn });
  const members = group.memberIds.map((studentId) => ({
    studentId,
    groupId: added.id,
  }));
  if (members.length > 0) await db.insert(mentorGroupMembers).values(members);
  return added.id;
}
