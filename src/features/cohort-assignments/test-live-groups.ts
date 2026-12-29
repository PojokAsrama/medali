import { and, eq, isNull, or, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentGroups,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroupPastMembers,
  mentorGroups,
  students,
} from "@/db/schema";

/** A kelompok pengasuhan as the checks of a penetapan look at it. */
export interface TestLiveGroup {
  id: string;
  studyProgramId: number;
  number: number;
  name: string | null;
  startsOn: string;
  endedAt: Date | null;
  endedBy: string | null;
  /** Each mentor line of the group that has no last day. */
  mentors: { mentorId: string; startsOn: string }[];
  /** The members of today, sorted. */
  studentIds: string[];
  /** Who the members were when the group was ended, sorted. */
  pastStudentIds: string[];
}

async function testLiveGroup(
  db: Database,
  group: typeof mentorGroups.$inferSelect,
): Promise<TestLiveGroup> {
  const mentors = await db
    .select({
      mentorId: mentorGroupMentors.mentorId,
      startsOn: mentorGroupMentors.startsOn,
    })
    .from(mentorGroupMentors)
    .where(
      and(
        eq(mentorGroupMentors.groupId, group.id),
        isNull(mentorGroupMentors.endsOn),
      ),
    );
  const members = await db
    .select({ studentId: mentorGroupMembers.studentId })
    .from(mentorGroupMembers)
    .where(eq(mentorGroupMembers.groupId, group.id));
  const past = await db
    .select({ studentId: mentorGroupPastMembers.studentId })
    .from(mentorGroupPastMembers)
    .where(eq(mentorGroupPastMembers.groupId, group.id));
  return {
    ...group,
    mentors,
    studentIds: members.map((member) => member.studentId).sort(),
    pastStudentIds: past.map((member) => member.studentId).sort(),
  };
}

/** The kelompok pengasuhan that a group of a fixed penetapan became. */
export async function testLiveIdOf(
  db: Database,
  draftGroupId: string,
): Promise<string> {
  const [group] = await db
    .select({ liveId: cohortAssignmentGroups.mentorGroupId })
    .from(cohortAssignmentGroups)
    .where(eq(cohortAssignmentGroups.id, draftGroupId));
  if (!group?.liveId) throw new Error("The group is not in force.");
  return group.liveId;
}

/**
 * Puts a student where Pengguna mahasiswa would: in a kelompok
 * pengasuhan in force, or in none for null.
 */
export async function placeTestMember(
  db: Database,
  studentId: string,
  liveGroupId: string | null,
): Promise<void> {
  await db
    .delete(mentorGroupMembers)
    .where(eq(mentorGroupMembers.studentId, studentId));
  if (liveGroupId === null) return;
  await db
    .insert(mentorGroupMembers)
    .values({ studentId, groupId: liveGroupId });
}

/**
 * Every kelompok pengasuhan, ended or not, that holds or held a student of
 * an angkatan, or that a check added for that angkatan without members.
 */
export async function testLiveGroupsOf(
  db: Database,
  cohortYear: number,
): Promise<TestLiveGroup[]> {
  const ofCohort = sql`exists (
    select 1 from ${students}
    where ${students.cohortYear} = ${cohortYear}
      and (${students.id} in (
        select ${mentorGroupMembers.studentId} from ${mentorGroupMembers}
        where ${mentorGroupMembers.groupId} = ${mentorGroups.id}
      ) or ${students.id} in (
        select ${mentorGroupPastMembers.studentId}
        from ${mentorGroupPastMembers}
        where ${mentorGroupPastMembers.groupId} = ${mentorGroups.id}
      ))
  )`;
  const groups = await db
    .select()
    .from(mentorGroups)
    .where(or(eq(mentorGroups.cohortYear, cohortYear), ofCohort));
  const read: TestLiveGroup[] = [];
  for (const group of groups) read.push(await testLiveGroup(db, group));
  return read;
}
