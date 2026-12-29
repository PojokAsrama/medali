import { and, asc, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  accounts,
  mentorGroupMembers,
  mentorReplacements,
  students,
} from "@/db/schema";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import { readOldGroupLines } from "@/mentoring/meeting-owner";
import {
  readSavedMeetings,
  unfilledMeetings,
} from "@/mentoring/unfilled-meetings";
import { IS_WAITING } from "@/mentoring/waiting-replacement";
import { groupName } from "@/ui/group-code";
import { mentorLabel } from "@/ui/mentor-label";
import type { ChosenGroup } from "./old-groups";
import { type RegroupSummary, regroupSummary } from "./regroup-summary";
import type { DraftGroup } from "./stored-assignment";

/** A replacement of the mentor of an old group that will not be carried out. */
export interface DroppedReplacement {
  id: string;
  group: string;
  newMentor: string;
  startsOn: string;
}

export interface ShownSummary extends RegroupSummary {
  replacements: DroppedReplacement[];
}

function readMembers(db: Database, groupIds: string[]) {
  return db
    .select({
      groupId: mentorGroupMembers.groupId,
      studentId: mentorGroupMembers.studentId,
    })
    .from(mentorGroupMembers)
    .innerJoin(students, eq(students.id, mentorGroupMembers.studentId))
    .where(and(inArray(mentorGroupMembers.groupId, groupIds), ACTIVE_MEMBER));
}

/**
 * The meetings the groups leave to their mentors without a list, as they
 * will stand once the regrouping is fixed: a meeting their students had
 * with a mentor of an earlier regrouping is not theirs.
 */
async function readNotFilled(
  db: Database,
  chosen: readonly ChosenGroup[],
  members: Awaited<ReturnType<typeof readMembers>>,
  periodId: string,
) {
  const groupIds = chosen.map((group) => group.id);
  const studentIds = members.map((member) => member.studentId);
  const [earlier, saved] = await Promise.all([
    readOldGroupLines(db, studentIds, periodId),
    readSavedMeetings(db, groupIds, periodId),
  ]);
  const next = members.flatMap((member) => {
    const group = chosen.find((one) => one.id === member.groupId);
    if (!group) return [];
    const { lastMeeting, mentor } = group;
    return {
      ...member,
      lastMeeting,
      mentorName: mentor?.name ?? null,
      mentorTitle: mentor?.title ?? null,
    };
  });
  return unfilledMeetings([...earlier, ...next], saved);
}

function readReplacements(db: Database, groupIds: string[]) {
  return db
    .select({
      id: mentorReplacements.id,
      groupId: mentorReplacements.groupId,
      name: accounts.name,
      title: accounts.title,
      startsOn: mentorReplacements.startsOn,
    })
    .from(mentorReplacements)
    .innerJoin(accounts, eq(accounts.id, mentorReplacements.newMentorId))
    .where(and(inArray(mentorReplacements.groupId, groupIds), IS_WAITING))
    .orderBy(asc(mentorReplacements.startsOn));
}

/**
 * The summary of a regrouping before it is fixed, of the groups chosen
 * and the draft as they stand: see `regroupSummary`. It also names the
 * replacements of a mentor of an old group that wait for their start
 * date, which fixing cancels.
 */
export async function readRegroupSummary(
  db: Database,
  periodId: string,
  chosen: readonly ChosenGroup[],
  draft: readonly DraftGroup[],
): Promise<ShownSummary> {
  const ids = chosen.map((group) => group.id);
  const [members, waiting] = await Promise.all([
    readMembers(db, ids),
    readReplacements(db, ids),
  ]);
  const notFilled = await readNotFilled(db, chosen, members, periodId);
  const summary = regroupSummary(
    chosen.map((group) => ({
      id: group.id,
      name: groupName(group),
      mentor: group.mentor && mentorLabel(group.mentor),
      notFilled: notFilled
        .filter((meeting) => meeting.groupId === group.id)
        .map((meeting) => meeting.number),
      studentIds: members
        .filter((member) => member.groupId === group.id)
        .map((member) => member.studentId),
    })),
    draft.map((group) => ({
      id: group.id,
      name: groupName(group),
      studentIds: group.members.map((member) => member.id),
    })),
  );
  const replacements = waiting.map(({ id, groupId, startsOn, ...mentor }) => {
    const group = chosen.find((one) => one.id === groupId);
    return {
      id,
      group: group ? groupName(group) : "-",
      newMentor: mentorLabel(mentor),
      startsOn,
    };
  });
  return { ...summary, replacements };
}
