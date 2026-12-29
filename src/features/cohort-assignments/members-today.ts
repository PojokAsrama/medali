import { eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentGroups,
  cohortAssignmentMembers,
  mentorGroupMembers,
  mentorGroupPastMembers,
} from "@/db/schema";

/**
 * The members each group of a penetapan has today, as a part of a read.
 * A group that became a kelompok pengasuhan in force, which is every
 * group of a fixed penetapan and no other, has the members of that
 * kelompok: a student placed, moved or taken out on Pengguna
 * mahasiswa after the penetapan is read where they are now. Any other
 * group has the members that were prepared for it, with the program studi
 * and jalur those added by hand had then. A group that is a "Kelompok
 * lama" now has the members it held when it was formed anew, told apart
 * by `isPast`: those students are in another group today.
 */
export function membersToday(db: Database) {
  const prepared = db
    .select({
      groupId: cohortAssignmentMembers.groupId,
      studentId: cohortAssignmentMembers.studentId,
      placedStudyProgramId: cohortAssignmentMembers.placedStudyProgramId,
      placedEntryPath: cohortAssignmentMembers.placedEntryPath,
      isPast: sql<boolean>`false`.as("is_past"),
    })
    .from(cohortAssignmentMembers)
    .innerJoin(
      cohortAssignmentGroups,
      eq(cohortAssignmentGroups.id, cohortAssignmentMembers.groupId),
    )
    .where(isNull(cohortAssignmentGroups.mentorGroupId));
  const inForce = db
    .select({
      groupId: cohortAssignmentGroups.id,
      studentId: mentorGroupMembers.studentId,
      placedStudyProgramId: sql<number | null>`null`.as(
        "placed_study_program_id",
      ),
      placedEntryPath: sql<
        typeof cohortAssignmentMembers.$inferSelect.placedEntryPath
      >`null`.as("placed_entry_path"),
      isPast: sql<boolean>`false`.as("is_past"),
    })
    .from(mentorGroupMembers)
    .innerJoin(
      cohortAssignmentGroups,
      eq(cohortAssignmentGroups.mentorGroupId, mentorGroupMembers.groupId),
    );
  const heldThen = db
    .select({
      groupId: cohortAssignmentGroups.id,
      studentId: mentorGroupPastMembers.studentId,
      placedStudyProgramId: sql<number | null>`null`.as(
        "placed_study_program_id",
      ),
      placedEntryPath: sql<
        typeof cohortAssignmentMembers.$inferSelect.placedEntryPath
      >`null`.as("placed_entry_path"),
      isPast: sql<boolean>`true`.as("is_past"),
    })
    .from(mentorGroupPastMembers)
    .innerJoin(
      cohortAssignmentGroups,
      eq(cohortAssignmentGroups.mentorGroupId, mentorGroupPastMembers.groupId),
    )
    .where(isNotNull(mentorGroupPastMembers.regroupedIn));
  return prepared.unionAll(inForce).unionAll(heldThen).as("members_today");
}
