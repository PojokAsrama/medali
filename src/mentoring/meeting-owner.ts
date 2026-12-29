import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  accounts,
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMentors,
  mentorGroupPastMembers,
  mentorGroups,
} from "@/db/schema";

/** A "Kelompok lama" of a student, and the last meeting that stays with it. */
export interface OldGroupLine {
  studentId: string;
  groupId: string;
  lastMeeting: number;
}

/**
 * The group a student has a meeting with, given their Kelompok lama of
 * the period, the first one first: the first whose last meeting is not
 * before it, or null for the group the student is in now. So each meeting
 * of a student belongs to one group only.
 */
export function ownerOfMeeting(
  lines: readonly OldGroupLine[],
  number: number,
): string | null {
  const owner = lines.find((line) => line.lastMeeting >= number);
  return owner?.groupId ?? null;
}

/** A group as the rule of who has which meeting looks at it. */
export interface MeetingGroup {
  id: string;
  /** Whether the group is a "Kelompok lama". */
  isOld: boolean;
}

/**
 * Of these members, those who have a meeting with this group. `lines`
 * are the Kelompok lama of all of them.
 */
export function membersWithMeeting<Member extends { id: string }>(
  members: readonly Member[],
  lines: readonly OldGroupLine[],
  group: MeetingGroup,
  number: number,
): Member[] {
  return members.filter((member) => {
    const own = lines.filter((line) => line.studentId === member.id);
    const owner = ownerOfMeeting(own, number);
    return owner === null ? !group.isOld : owner === group.id;
  });
}

/** A line with the mentor the group had when it was formed anew. */
export interface StoredOldGroupLine extends OldGroupLine {
  mentorName: string | null;
  mentorTitle: string | null;
}

/**
 * The Kelompok lama of these students in a period, the first one first:
 * those a regrouping in force moved them out of. They are in the order
 * they became old, which is not that of the rounds: an earlier round that
 * was cancelled can be fixed again after a later one.
 */
export function readOldGroupLines(
  db: Database,
  studentIds: readonly string[],
  periodId: string,
): Promise<StoredOldGroupLine[]> {
  if (studentIds.length === 0) return Promise.resolve([]);
  return db
    .select({
      studentId: mentorGroupPastMembers.studentId,
      groupId: mentorGroupPastMembers.groupId,
      lastMeeting: cohortAssignmentOldGroups.lastMeeting,
      mentorName: accounts.name,
      mentorTitle: accounts.title,
    })
    .from(mentorGroupPastMembers)
    .innerJoin(
      cohortAssignments,
      eq(cohortAssignments.id, mentorGroupPastMembers.regroupedIn),
    )
    .innerJoin(
      cohortAssignmentOldGroups,
      and(
        eq(cohortAssignmentOldGroups.assignmentId, cohortAssignments.id),
        eq(cohortAssignmentOldGroups.groupId, mentorGroupPastMembers.groupId),
      ),
    )
    .innerJoin(
      mentorGroups,
      eq(mentorGroups.id, mentorGroupPastMembers.groupId),
    )
    .leftJoin(
      mentorGroupMentors,
      and(
        eq(mentorGroupMentors.groupId, mentorGroupPastMembers.groupId),
        isNull(mentorGroupMentors.endsOn),
      ),
    )
    .leftJoin(accounts, eq(accounts.id, mentorGroupMentors.mentorId))
    .where(
      and(
        inArray(mentorGroupPastMembers.studentId, [...studentIds]),
        eq(cohortAssignments.status, "fixed"),
        eq(cohortAssignments.periodId, periodId),
      ),
    )
    .orderBy(asc(mentorGroups.endedAt), asc(mentorGroups.id));
}
