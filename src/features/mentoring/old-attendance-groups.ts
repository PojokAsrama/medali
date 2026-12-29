import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import {
  accounts,
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMentors,
  mentorGroups,
  studyPrograms,
} from "@/db/schema";
import type { AttendanceGroup } from "./attendance-groups";

/** What a "Kelompok lama" still takes. */
export interface OldGroupTerms {
  /** The last meeting that stays with its mentor, 0 for none. */
  lastMeeting: number;
  /** The day of the regrouping: no later day can be filled in. */
  regroupedOn: string;
}

/** A "Kelompok lama" with what its lists still take. */
export type OldAttendanceGroup = AttendanceGroup & { old: OldGroupTerms };

const FORMED_ANEW = and(
  eq(cohortAssignments.id, cohortAssignmentOldGroups.assignmentId),
  eq(cohortAssignments.status, "fixed"),
);

/**
 * What a group still takes as a "Kelompok lama" of a period, or null for
 * one that is none: its regrouping was cancelled, or was in another
 * period.
 */
export async function readOldGroupTerms(
  db: Database,
  groupId: string,
  periodId: string,
): Promise<OldGroupTerms | null> {
  const [found] = await db
    .select({
      lastMeeting: cohortAssignmentOldGroups.lastMeeting,
      regroupedOn: cohortAssignments.effectiveOn,
    })
    .from(cohortAssignmentOldGroups)
    .innerJoin(cohortAssignments, FORMED_ANEW)
    .where(
      and(
        eq(cohortAssignmentOldGroups.groupId, groupId),
        eq(cohortAssignments.periodId, periodId),
      ),
    );
  if (!found?.regroupedOn) return null;
  return { lastMeeting: found.lastMeeting, regroupedOn: found.regroupedOn };
}

/**
 * The "Kelompok lama" of a period whose mentors were the ones a row limit
 * names, for them to complete the lists. The limit is that of the groups
 * the account may fill in for, null for one that only reads: a role that
 * reads every group does not take them from a mentor who has it as well.
 */
export async function listOldAttendanceGroups(
  db: Database,
  fillLimit: RowLimit | null,
  periodId: string,
): Promise<OldAttendanceGroup[]> {
  if (fillLimit === null || fillLimit.kind === "all") return [];
  if (fillLimit.menteesOf.length === 0) return [];
  const rows = await db
    .select({
      id: mentorGroups.id,
      stage: mentorGroups.stage,
      entryPath: mentorGroups.entryPath,
      number: mentorGroups.number,
      name: mentorGroups.name,
      programCode: studyPrograms.code,
      mentorId: accounts.id,
      mentorName: accounts.name,
      mentorTitle: accounts.title,
      lastMeeting: cohortAssignmentOldGroups.lastMeeting,
      regroupedOn: cohortAssignments.effectiveOn,
    })
    .from(cohortAssignmentOldGroups)
    .innerJoin(cohortAssignments, FORMED_ANEW)
    .innerJoin(
      mentorGroups,
      eq(mentorGroups.id, cohortAssignmentOldGroups.groupId),
    )
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .innerJoin(
      mentorGroupMentors,
      and(
        eq(mentorGroupMentors.groupId, mentorGroups.id),
        isNull(mentorGroupMentors.endsOn),
      ),
    )
    .innerJoin(accounts, eq(accounts.id, mentorGroupMentors.mentorId))
    .where(
      and(
        eq(cohortAssignments.periodId, periodId),
        inArray(mentorGroupMentors.mentorId, fillLimit.menteesOf),
      ),
    )
    .orderBy(
      asc(mentorGroups.stage),
      asc(studyPrograms.name),
      asc(mentorGroups.number),
    );
  return rows.map((row) => {
    const { mentorId, mentorName, mentorTitle, ...rest } = row;
    const { lastMeeting, regroupedOn, ...group } = rest;
    if (regroupedOn === null) throw new Error("A fixed regrouping has no day.");
    return {
      ...group,
      mentor: { id: mentorId, name: mentorName, title: mentorTitle },
      old: { lastMeeting, regroupedOn },
    };
  });
}
