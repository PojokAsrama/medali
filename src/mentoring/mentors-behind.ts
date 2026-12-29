import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMentors,
  mentorGroupPastMembers,
} from "@/db/schema";
import { readOldGroupLines } from "./meeting-owner";
import { readSavedMeetings, unfilledMeetings } from "./unfilled-meetings";

/** The "Kelompok lama" of a period, each with its mentor and a member. */
function readOldGroupsOf(db: Database, mentorIds: string[], periodId: string) {
  return db
    .select({
      groupId: mentorGroupMentors.groupId,
      mentorId: mentorGroupMentors.mentorId,
      studentId: mentorGroupPastMembers.studentId,
    })
    .from(mentorGroupMentors)
    .innerJoin(
      cohortAssignmentOldGroups,
      eq(cohortAssignmentOldGroups.groupId, mentorGroupMentors.groupId),
    )
    .innerJoin(
      cohortAssignments,
      eq(cohortAssignments.id, cohortAssignmentOldGroups.assignmentId),
    )
    .innerJoin(
      mentorGroupPastMembers,
      and(
        eq(mentorGroupPastMembers.groupId, mentorGroupMentors.groupId),
        eq(mentorGroupPastMembers.regroupedIn, cohortAssignments.id),
      ),
    )
    .where(
      and(
        inArray(mentorGroupMentors.mentorId, mentorIds),
        isNull(mentorGroupMentors.endsOn),
        eq(cohortAssignments.status, "fixed"),
        eq(cohortAssignments.periodId, periodId),
      ),
    );
}

/**
 * Which of these accounts are the mentor of a "Kelompok lama" that still
 * has a meeting of the period without a list. Nobody else can fill it in.
 */
export async function readMentorsBehind(
  db: Database,
  mentorIds: string[],
  periodId: string,
): Promise<string[]> {
  if (mentorIds.length === 0) return [];
  const held = await readOldGroupsOf(db, mentorIds, periodId);
  if (held.length === 0) return [];
  const groupIds = [...new Set(held.map((one) => one.groupId))];
  const studentIds = [...new Set(held.map((one) => one.studentId))];
  const [lines, saved] = await Promise.all([
    readOldGroupLines(db, studentIds, periodId),
    readSavedMeetings(db, groupIds, periodId),
  ]);
  // A student regrouped twice has lines of other groups too, whose lists
  // were not read: only the groups held here are looked at below.
  const missing = new Set(
    unfilledMeetings(lines, saved).map((meeting) => meeting.groupId),
  );
  const behind = held.filter((one) => missing.has(one.groupId));
  return [...new Set(behind.map((one) => one.mentorId))];
}
