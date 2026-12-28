import { and, asc, eq, isNull, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import {
  accounts,
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMentors,
  mentorGroups,
  mentoringMeetings,
  studyPrograms,
} from "@/db/schema";
import { NOT_ENDED } from "@/mentoring/group-in-force";
import { MEMBERS } from "@/mentoring/member-count";
import type { ShownGroup } from "@/ui/group-code";
import type { AssignmentKey } from "./assignment-key";
import { isAssignmentOf } from "./assignment-writes";
import type { ChosenMentor } from "./stored-assignment";
import { inProgramsOf } from "./visible-assignments";

/** A group in force that a regrouping may form anew. */
export interface GroupToRegroup extends ShownGroup {
  id: string;
  programName: string;
  /** The mentor of today, or null for a group without one. */
  mentor: ChosenMentor | null;
  /** How many Aktif students it holds. */
  members: number;
  /** The last meeting of the period whose list is saved, or 0. */
  savedMeeting: number;
  /**
   * "Pertemuan terakhir dengan pengasuh lama" of a group that is chosen,
   * never below `savedMeeting`, or null for one that is not.
   */
  lastMeeting: number | null;
}

/** A group the regrouping of a key forms anew. A penetapan has none. */
export function isRegroupedIn(key: AssignmentKey, groupId: AnyPgColumn): SQL {
  return sql`exists (
    select 1 from ${cohortAssignmentOldGroups}
    inner join ${cohortAssignments}
      on ${cohortAssignments.id} = ${cohortAssignmentOldGroups.assignmentId}
    where ${cohortAssignmentOldGroups.groupId} = ${groupId}
      and ${isAssignmentOf(key)}
  )`;
}

/** The number of the last meeting a group saved in a period, or 0. */
function savedMeetingIn(periodId: string) {
  return sql`(
    select coalesce(max(${mentoringMeetings.number}), 0)
    from ${mentoringMeetings}
    where ${mentoringMeetings.groupId} = ${mentorGroups.id}
      and ${mentoringMeetings.periodId} = ${periodId}
  )`.mapWith(Number);
}

/**
 * The later of the meeting staff filled in and the last one whose list is
 * saved: a list the old mentor saved after the choice counts too.
 */
function lastMeetingIn(periodId: string) {
  return sql<
    number | null
  >`case when ${cohortAssignmentOldGroups.groupId} is not null
    then greatest(${cohortAssignmentOldGroups.lastMeeting}, ${savedMeetingIn(periodId)})
  end`.mapWith(cohortAssignmentOldGroups.lastMeeting);
}

function chosenIn(key: AssignmentKey) {
  return and(
    eq(cohortAssignmentOldGroups.groupId, mentorGroups.id),
    sql`${cohortAssignmentOldGroups.assignmentId} = (
      select ${cohortAssignments.id} from ${cohortAssignments}
      where ${isAssignmentOf(key)}
    )`,
  );
}

/**
 * The groups in force of a Tahapan that an account with this limit may
 * see, also those of an earlier period, each with whether the regrouping
 * a key names forms it anew.
 */
export async function readGroupsToRegroup(
  db: Database,
  limit: RowLimit,
  key: AssignmentKey,
): Promise<GroupToRegroup[]> {
  const rows = await db
    .select({
      id: mentorGroups.id,
      stage: mentorGroups.stage,
      entryPath: mentorGroups.entryPath,
      number: mentorGroups.number,
      name: mentorGroups.name,
      programName: studyPrograms.name,
      programCode: studyPrograms.code,
      mentorId: accounts.id,
      mentorName: accounts.name,
      mentorTitle: accounts.title,
      members: MEMBERS,
      savedMeeting: savedMeetingIn(key.periodId),
      lastMeeting: lastMeetingIn(key.periodId),
    })
    .from(mentorGroups)
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .leftJoin(
      mentorGroupMentors,
      and(
        eq(mentorGroupMentors.groupId, mentorGroups.id),
        isNull(mentorGroupMentors.endsOn),
      ),
    )
    .leftJoin(accounts, eq(accounts.id, mentorGroupMentors.mentorId))
    .leftJoin(cohortAssignmentOldGroups, chosenIn(key))
    .where(
      and(
        eq(mentorGroups.stage, key.stage),
        NOT_ENDED,
        inProgramsOf(limit, mentorGroups.studyProgramId),
      ),
    )
    .orderBy(
      asc(mentorGroups.entryPath),
      asc(studyPrograms.name),
      asc(mentorGroups.number),
    );
  return rows.map(({ mentorId, mentorName, mentorTitle, ...group }) => {
    if (mentorId === null || mentorName === null) {
      return { ...group, mentor: null };
    }
    const mentor = { id: mentorId, name: mentorName, title: mentorTitle };
    return { ...group, mentor };
  });
}

/** Whether a Tahapan has a group in force that could be formed anew. */
export async function readHasGroupsInForce(
  db: Database,
  stage: number,
): Promise<boolean> {
  const [group] = await db
    .select({ id: mentorGroups.id })
    .from(mentorGroups)
    .where(and(eq(mentorGroups.stage, stage), NOT_ENDED))
    .limit(1);
  return group !== undefined;
}

/** A group that is chosen to be formed anew. */
export type ChosenGroup = GroupToRegroup & { lastMeeting: number };

/** Of these groups, those the regrouping forms anew. */
export function chosenGroups(groups: readonly GroupToRegroup[]): ChosenGroup[] {
  const chosen: ChosenGroup[] = [];
  for (const group of groups) {
    const { lastMeeting } = group;
    if (lastMeeting !== null) chosen.push({ ...group, lastMeeting });
  }
  return chosen;
}
