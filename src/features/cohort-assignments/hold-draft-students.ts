import { asc, eq, inArray, or } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentGroups,
  cohortAssignmentMembers,
  cohortAssignmentOldGroups,
  mentorGroupMembers,
  students,
} from "@/db/schema";

/**
 * Holds the record of every student the stored groups of a draft name,
 * and of every member of the groups a regrouping forms anew, until the transaction ends. A save or a removal of one of them on
 * Pengguna mahasiswa holds the same record, so it waits for the
 * penetapan, or the penetapan waits for it and then reads what it left.
 * A removed student is held like the others: their removal may be the
 * save that has not ended yet.
 */
export async function holdDraftStudents(
  tx: Database,
  assignmentId: string,
): Promise<void> {
  const membersOfDraft = tx
    .select({ id: cohortAssignmentMembers.studentId })
    .from(cohortAssignmentMembers)
    .innerJoin(
      cohortAssignmentGroups,
      eq(cohortAssignmentGroups.id, cohortAssignmentMembers.groupId),
    )
    .where(eq(cohortAssignmentGroups.assignmentId, assignmentId));
  const membersToRegroup = tx
    .select({ id: mentorGroupMembers.studentId })
    .from(mentorGroupMembers)
    .innerJoin(
      cohortAssignmentOldGroups,
      eq(cohortAssignmentOldGroups.groupId, mentorGroupMembers.groupId),
    )
    .where(eq(cohortAssignmentOldGroups.assignmentId, assignmentId));
  await tx
    .select({ id: students.id })
    .from(students)
    .where(
      or(
        inArray(students.id, membersOfDraft),
        inArray(students.id, membersToRegroup),
      ),
    )
    // Always in the same order: two saves that hold several students
    // would otherwise each wait for a student the other holds, until the
    // database gives one of them up.
    .orderBy(asc(students.id))
    // Not the stronger "update": that one also stops lines that point at
    // a student from being written, such as the member lines of another
    // penetapan cancelled at the same moment, or a line of a log.
    .for("no key update");
}
