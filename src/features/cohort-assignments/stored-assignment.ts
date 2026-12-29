import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import {
  accounts,
  cohortAssignmentChanges,
  cohortAssignmentGroups,
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMentors,
  students,
  studyPrograms,
} from "@/db/schema";
import type { ShownGroup } from "@/ui/group-code";
import type { AssignmentKey } from "./assignment-key";
import type { AssignmentStatus, ChangeAction } from "./assignment-steps";
import { isAssignmentOf } from "./assignment-writes";
import { LEFT_DRAFT } from "./dropped-members";
import { membersToday } from "./members-today";
import { inProgramsOf } from "./visible-assignments";

type Student = typeof students.$inferSelect;

/** A program studi and jalur. */
export type Place = Pick<Student, "studyProgramId" | "entryPath">;

/**
 * A student of a group being prepared, as "Anggota" lists them, with
 * their own program studi and jalur of today.
 */
export interface DraftMember
  extends Pick<
    Student,
    | "id"
    | "nim"
    | "name"
    | "sex"
    | "province"
    | "className"
    | "studyProgramId"
    | "entryPath"
    | "cohortYear"
  > {
  /**
   * The program studi and jalur the student had when added by hand to a
   * group of another, or null for one placed in the place of the group.
   */
  placedIn: Place | null;
}

/**
 * The mentor of a group: of today for a group in force, or else the one
 * chosen. The NIP of the mentor is never read.
 */
export interface ChosenMentor {
  id: string;
  name: string;
  title: string | null;
}

/**
 * A group of a penetapan, with the mentor chosen for it and its members.
 * It is of the Tahapan of its penetapan.
 */
export interface DraftGroup extends ShownGroup {
  id: string;
  studyProgramId: number;
  programName: string;
  /** Null while no mentor is chosen. */
  mentor: ChosenMentor | null;
  /**
   * The day the mentor of today took the group in force, or null for a
   * group of a penetapan that is not fixed.
   */
  mentorSince: string | null;
  /**
   * The day the group became a "Kelompok lama". Its members are then
   * those it held that day. Null or left out for any other group.
   */
  regroupedOn?: string | null;
  /** By name. */
  members: DraftMember[];
}

/** One line of "Riwayat proses". */
export interface LogLine {
  id: string;
  at: Date;
  action: ChangeAction;
  /** The name of who did it. */
  by: string;
}

/** The penetapan of one Tahapan, as far as an account may see it. */
export interface StoredAssignment {
  id: string;
  /** The Tahapan: 1 for Penanaman to 4 for Pematangan. */
  stage: number;
  /** 0 for the penetapan, and from 1 for each regrouping after it. */
  round: number;
  status: AssignmentStatus;
  /** "Alasan perombakan", of a regrouping only. */
  reason: string | null;
  decreeNumber: string | null;
  effectiveOn: string | null;
  version: number;
  /** The name of who saved it last: for a fixed one, who fixed it. */
  savedBy: string;
  /** The Reguler jalur first, then by program studi and number. */
  groups: DraftGroup[];
  /**
   * How many students its stored groups still name who were removed or
   * are not Aktif any more. No group here lists them.
   */
  dropped: number;
  /** The newest first. Empty when it was not read. */
  log: LogLine[];
}

const ASSIGNMENT = {
  id: cohortAssignments.id,
  round: cohortAssignments.round,
  status: cohortAssignments.status,
  reason: cohortAssignments.reason,
  decreeNumber: cohortAssignments.decreeNumber,
  effectiveOn: cohortAssignments.effectiveOn,
  version: cohortAssignments.version,
  savedBy: accounts.name,
};

const mentor = alias(accounts, "mentor");

/** The mentor line of today of the kelompok a group became, if any. */
const lineToday = alias(mentorGroupMentors, "line_today");

/**
 * A group that became a kelompok in force has the mentor of that
 * kelompok today, so a replacement there shows here. Any other group has
 * the mentor chosen for it.
 */
const MENTOR_ID_TODAY = sql<
  string | null
>`coalesce(${lineToday.mentorId}, ${cohortAssignmentGroups.mentorId})`;

/** The day a regrouping in force formed the kelompok anew, if any. */
const REGROUPED_ON = sql<string | null>`(
  select later.effective_on from ${cohortAssignmentOldGroups}
  inner join ${cohortAssignments} later
    on later.id = ${cohortAssignmentOldGroups.assignmentId}
  where ${cohortAssignmentOldGroups.groupId} = ${cohortAssignmentGroups.mentorGroupId}
    and later.status = 'fixed'
)`;

const GROUP = {
  id: cohortAssignmentGroups.id,
  studyProgramId: cohortAssignmentGroups.studyProgramId,
  entryPath: cohortAssignmentGroups.entryPath,
  number: cohortAssignmentGroups.number,
  name: cohortAssignmentGroups.name,
  programName: studyPrograms.name,
  programCode: studyPrograms.code,
  mentorId: MENTOR_ID_TODAY,
  mentorName: mentor.name,
  mentorTitle: mentor.title,
  mentorSince: lineToday.startsOn,
  regroupedOn: REGROUPED_ON,
};

const MEMBER = {
  id: students.id,
  nim: students.nim,
  name: students.name,
  sex: students.sex,
  province: students.province,
  className: students.className,
  studyProgramId: students.studyProgramId,
  entryPath: students.entryPath,
  cohortYear: students.cohortYear,
  hasLeft: LEFT_DRAFT,
};

function readGroupRows(db: Database, limit: RowLimit, assignmentId: string) {
  return db
    .select(GROUP)
    .from(cohortAssignmentGroups)
    .innerJoin(
      studyPrograms,
      eq(studyPrograms.id, cohortAssignmentGroups.studyProgramId),
    )
    .leftJoin(
      lineToday,
      and(
        eq(lineToday.groupId, cohortAssignmentGroups.mentorGroupId),
        isNull(lineToday.endsOn),
      ),
    )
    .leftJoin(mentor, eq(mentor.id, MENTOR_ID_TODAY))
    .where(
      and(
        eq(cohortAssignmentGroups.assignmentId, assignmentId),
        inProgramsOf(limit, cohortAssignmentGroups.studyProgramId),
      ),
    )
    .orderBy(
      asc(cohortAssignmentGroups.entryPath),
      asc(studyPrograms.name),
      asc(cohortAssignmentGroups.number),
    );
}

function readMemberRows(db: Database, limit: RowLimit, assignmentId: string) {
  const today = membersToday(db);
  return db
    .select({
      ...MEMBER,
      groupId: today.groupId,
      placedStudyProgramId: today.placedStudyProgramId,
      placedEntryPath: today.placedEntryPath,
    })
    .from(today)
    .innerJoin(
      cohortAssignmentGroups,
      eq(cohortAssignmentGroups.id, today.groupId),
    )
    .innerJoin(students, eq(students.id, today.studentId))
    .where(
      and(
        eq(cohortAssignmentGroups.assignmentId, assignmentId),
        inProgramsOf(limit, cohortAssignmentGroups.studyProgramId),
      ),
    )
    .orderBy(asc(students.name), asc(students.nim));
}

function readLog(db: Database, assignmentId: string): Promise<LogLine[]> {
  return db
    .select({
      id: cohortAssignmentChanges.id,
      at: cohortAssignmentChanges.changedAt,
      action: cohortAssignmentChanges.action,
      by: accounts.name,
    })
    .from(cohortAssignmentChanges)
    .innerJoin(accounts, eq(accounts.id, cohortAssignmentChanges.changedBy))
    .where(eq(cohortAssignmentChanges.assignmentId, assignmentId))
    .orderBy(desc(cohortAssignmentChanges.changedAt));
}

type GroupRow = Awaited<ReturnType<typeof readGroupRows>>[number];
type MemberRow = Awaited<ReturnType<typeof readMemberRows>>[number];

function chosenMentor(row: GroupRow): ChosenMentor | null {
  if (row.mentorId === null || row.mentorName === null) return null;
  return { id: row.mentorId, name: row.mentorName, title: row.mentorTitle };
}

function placedIn(row: MemberRow): Place | null {
  if (row.placedStudyProgramId === null || row.placedEntryPath === null) {
    return null;
  }
  return {
    studyProgramId: row.placedStudyProgramId,
    entryPath: row.placedEntryPath,
  };
}

function membersOf(rows: MemberRow[], groupId: string): DraftMember[] {
  const members: DraftMember[] = [];
  for (const row of rows) {
    if (row.groupId !== groupId || row.hasLeft) continue;
    members.push({
      id: row.id,
      nim: row.nim,
      name: row.name,
      sex: row.sex,
      province: row.province,
      className: row.className,
      studyProgramId: row.studyProgramId,
      entryPath: row.entryPath,
      cohortYear: row.cohortYear,
      placedIn: placedIn(row),
    });
  }
  return members;
}

function draftGroup(
  row: GroupRow,
  members: MemberRow[],
  stage: number,
): DraftGroup {
  const { mentorId, mentorName, mentorTitle, ...group } = row;
  return {
    ...group,
    stage,
    mentor: chosenMentor(row),
    members: membersOf(members, row.id),
  };
}

/**
 * The penetapan of a Tahapan in an academic period with its groups,
 * their members and its log, or null for a Tahapan that has none there. An account held to its
 * study programs is given the groups of those programs only. The groups
 * of a fixed one hold the members and the mentor they have today, and
 * those of any other the members and the mentor prepared for them: see
 * `membersToday`. A student
 * who was removed or is not Aktif any more is in no group here, only
 * counted: the next save takes them out of what is stored. The log is
 * left unread, and given empty, when the caller says it is not shown.
 */
export async function readAssignment(
  db: Database,
  limit: RowLimit,
  key: AssignmentKey,
  withLog = true,
): Promise<StoredAssignment | null> {
  const [assignment] = await db
    .select(ASSIGNMENT)
    .from(cohortAssignments)
    .innerJoin(accounts, eq(accounts.id, cohortAssignments.savedBy))
    .where(isAssignmentOf(key));
  if (!assignment) return null;
  const [groups, members, log] = await Promise.all([
    readGroupRows(db, limit, assignment.id),
    readMemberRows(db, limit, assignment.id),
    withLog ? readLog(db, assignment.id) : [],
  ]);
  return {
    ...assignment,
    stage: key.stage,
    groups: groups.map((group) => draftGroup(group, members, key.stage)),
    dropped: members.filter((member) => member.hasLeft).length,
    log,
  };
}
