import { and, asc, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  accounts,
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupPastMembers,
  mentorGroups,
  mentoringAttendance,
  mentoringMeetings,
  students,
} from "@/db/schema";
import {
  type AttendanceMark,
  MEETINGS_PER_PERIOD,
} from "@/mentoring/meeting-ids";
import { pageWithin } from "@/ui/list-pages";
import {
  type GroupFacts,
  type GroupMember,
  type GroupMentorLine,
  readGroupFacts,
  readMembers,
  readMentorLines,
} from "./group-detail";
import { LISTED_MEMBER } from "./member-conditions";
import { type MemberCounts, readMemberCounts } from "./member-page";
import { maySeeGroup } from "./visible-groups";

/** A meeting of a "Kelompok lama" as its page shows it, to read only. */
export interface OldGroupMeeting {
  number: number;
  /** Null for a meeting without a saved list. */
  saved:
    | ({ heldOn: string; topic: string } & Record<AttendanceMark, number>)
    | null;
  /** Whether the new mentor has the meeting. */
  isPassedOn: boolean;
}

/** The regrouping that formed a group anew. */
export interface Regrouping {
  /** 1 for "Perombakan ke-1" of its Tahapan and period. */
  round: number;
  day: string;
  reason: string;
  /** The name of who fixed it. */
  by: string;
}

/** What the page of one "Kelompok lama" shows. */
export interface OldGroupDetail extends GroupFacts {
  regrouping: Regrouping;
  mentors: GroupMentorLine[];
  meetings: OldGroupMeeting[];
  /** One page of the members it held when it was formed anew. */
  members: GroupMember[];
  memberPage: number;
  memberCounts: MemberCounts;
}

export type OldGroupAnswer =
  | { kind: "not_found" }
  | { kind: "refused" }
  | { kind: "found"; group: OldGroupDetail };

const NOT_FOUND = { kind: "not_found" } as const;

async function readRegrouping(db: Database, groupId: string) {
  const [found] = await db
    .select({
      round: cohortAssignments.round,
      day: cohortAssignments.effectiveOn,
      reason: cohortAssignments.reason,
      by: accounts.name,
      periodId: cohortAssignments.periodId,
      lastMeeting: cohortAssignmentOldGroups.lastMeeting,
    })
    .from(cohortAssignmentOldGroups)
    .innerJoin(
      cohortAssignments,
      and(
        eq(cohortAssignments.id, cohortAssignmentOldGroups.assignmentId),
        eq(cohortAssignments.status, "fixed"),
      ),
    )
    .innerJoin(accounts, eq(accounts.id, cohortAssignments.savedBy))
    .where(eq(cohortAssignmentOldGroups.groupId, groupId));
  if (!found) return null;
  const { day, reason, periodId } = found;
  if (day === null || reason === null || periodId === null) {
    throw new Error("A fixed regrouping has no day, reason or period.");
  }
  return { ...found, day, reason, periodId };
}

function countOf(mark: AttendanceMark) {
  return sql<number>`(count(*) filter (where ${mentoringAttendance.mark} = ${mark}))::int`;
}

async function readMeetings(
  db: Database,
  groupId: string,
  { periodId, lastMeeting }: { periodId: string; lastMeeting: number },
): Promise<OldGroupMeeting[]> {
  const rows = await db
    .select({
      number: mentoringMeetings.number,
      heldOn: mentoringMeetings.heldOn,
      topic: mentoringMeetings.topic,
      present: countOf("present"),
      excused: countOf("excused"),
      sick: countOf("sick"),
      absent: countOf("absent"),
    })
    .from(mentoringMeetings)
    .leftJoin(
      mentoringAttendance,
      eq(mentoringAttendance.meetingId, mentoringMeetings.id),
    )
    .where(
      and(
        eq(mentoringMeetings.groupId, groupId),
        eq(mentoringMeetings.periodId, periodId),
      ),
    )
    .groupBy(mentoringMeetings.id)
    .orderBy(asc(mentoringMeetings.number));
  return Array.from({ length: MEETINGS_PER_PERIOD }, (_, place) => {
    const number = place + 1;
    const row = rows.find((one) => one.number === number);
    const isPassedOn = number > lastMeeting;
    if (row === undefined) return { number, saved: null, isPassedOn };
    const { number: _number, ...saved } = row;
    return { number, saved, isPassedOn };
  });
}

/** The students a group held when it was formed anew, as its page lists them. */
function heldThen(db: Database, groupId: string): SQL {
  const members = db
    .select({ id: mentorGroupPastMembers.studentId })
    .from(mentorGroupPastMembers)
    .where(
      and(
        eq(mentorGroupPastMembers.groupId, groupId),
        sql`${mentorGroupPastMembers.regroupedIn} is not null`,
      ),
    );
  return and(inArray(students.id, members), LISTED_MEMBER) ?? sql`false`;
}

/**
 * One "Kelompok lama" for an account with this row limit: who formed it
 * anew and when, its mentors, the lists of its meetings and one page of
 * the members it held then. Any other group is not found here, and one
 * outside the account's rows is refused, as the page of a group in force.
 */
export async function readOldGroup(
  db: Database,
  limit: RowLimit,
  id: string,
  detailVisible: SQL | null,
  memberPage = 1,
): Promise<OldGroupAnswer> {
  // The database refuses to compare its ids with a text of another shape.
  if (!isUuid(id)) return NOT_FOUND;
  const regrouping = await readRegrouping(db, id);
  if (regrouping === null) return NOT_FOUND;
  const facts = await readGroupFacts(db, eq(mentorGroups.id, id));
  if (facts === null) return NOT_FOUND;
  if (!maySeeGroup(limit, facts.studyProgramId)) return { kind: "refused" };
  const listed = heldThen(db, id);
  const [mentors, meetings, memberCounts] = await Promise.all([
    readMentorLines(db, id),
    readMeetings(db, id, regrouping),
    readMemberCounts(db, listed),
  ]);
  const given = pageWithin(memberPage, memberCounts.listed);
  const members = await readMembers(db, listed, detailVisible, given);
  const { round, day, reason, by } = regrouping;
  return {
    kind: "found",
    group: {
      ...facts,
      regrouping: { round, day, reason, by },
      mentors,
      meetings,
      members,
      memberPage: given,
      memberCounts,
    },
  };
}
