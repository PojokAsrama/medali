import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  accounts,
  cohortAssignments,
  mentorGroupMentors,
  mentorGroupPastMembers,
  mentorGroups,
  studyPrograms,
} from "@/db/schema";
import type { ShownGroup } from "@/ui/group-code";
import { mentorLabel } from "@/ui/mentor-label";

/** A "Kelompok lama" a student was in, as their own profile names it. */
export interface ShownOldGroup extends ShownGroup {
  /** Its mentor of then with the gelar. Null for a group without one. */
  mentor: string | null;
  /** The day the student moved to a new group. */
  regroupedOn: string;
  /**
   * The address of its page. Left out or null when the reader may not
   * open that page: the group is then plain text.
   */
  address?: string | null;
}

/** The same as the detail of a student has it, for a link to its page. */
export interface StudentOldGroup extends ShownOldGroup {
  id: string;
  /** Decides which accounts may open the group's page. */
  studyProgramId: number;
}

/** A group with only what a screen says of it. */
export function shownOldGroup(group: StudentOldGroup): ShownOldGroup {
  const { id: _id, studyProgramId: _program, ...shown } = group;
  return shown;
}

/**
 * The "Kelompok lama" of one student, the newest first. It does not ask
 * who is reading: call it only for a student the account was already
 * shown.
 */
export async function readStudentOldGroups(
  db: Database,
  studentId: string,
): Promise<StudentOldGroup[]> {
  const rows = await db
    .select({
      id: mentorGroups.id,
      studyProgramId: mentorGroups.studyProgramId,
      stage: mentorGroups.stage,
      entryPath: mentorGroups.entryPath,
      number: mentorGroups.number,
      name: mentorGroups.name,
      programCode: studyPrograms.code,
      mentorName: accounts.name,
      mentorTitle: accounts.title,
      regroupedOn: cohortAssignments.effectiveOn,
    })
    .from(mentorGroupPastMembers)
    .innerJoin(
      cohortAssignments,
      and(
        eq(cohortAssignments.id, mentorGroupPastMembers.regroupedIn),
        eq(cohortAssignments.status, "fixed"),
      ),
    )
    .innerJoin(
      mentorGroups,
      eq(mentorGroups.id, mentorGroupPastMembers.groupId),
    )
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .leftJoin(
      mentorGroupMentors,
      and(
        eq(mentorGroupMentors.groupId, mentorGroups.id),
        isNull(mentorGroupMentors.endsOn),
      ),
    )
    .leftJoin(accounts, eq(accounts.id, mentorGroupMentors.mentorId))
    .where(eq(mentorGroupPastMembers.studentId, studentId))
    .orderBy(
      desc(cohortAssignments.effectiveOn),
      desc(mentorGroups.endedAt),
      asc(mentorGroups.id),
    );
  return rows.map(({ mentorName, mentorTitle, regroupedOn, ...group }) => {
    if (regroupedOn === null) throw new Error("A fixed regrouping has no day.");
    const mentor =
      mentorName === null
        ? null
        : mentorLabel({ name: mentorName, title: mentorTitle });
    return { ...group, mentor, regroupedOn };
  });
}
