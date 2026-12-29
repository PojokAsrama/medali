import { and, eq, ne } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  accounts,
  mentorGroupMembers,
  mentorGroups,
  mentoringMeetings,
} from "@/db/schema";
import { cameBack } from "@/mentoring/came-back";
import { countedMarks, marksOfStudents } from "@/mentoring/counted-marks";
import type { StoredOldGroupLine } from "@/mentoring/meeting-owner";
import { IS_REGROUPED } from "@/mentoring/old-group";
import {
  readSavedMeetings,
  type UnfilledMeeting,
  unfilledMeetings,
} from "@/mentoring/unfilled-meetings";
import { mentorLabel } from "@/ui/mentor-label";
import type { CarriedMark } from "./meetings-overview";

/** What members of a regrouped group have on the lists of other mentors. */
export interface OthersLists {
  carried: CarriedMark[];
  unfilled: UnfilledMeeting[];
}

/** The mentors who still have to fill in the meeting of a number, each once. */
export function mentorsWaitedFor(
  unfilled: readonly UnfilledMeeting[],
  number: number,
): string[] {
  const mentors = unfilled
    .filter((meeting) => meeting.number === number)
    .map((meeting) => meeting.mentor);
  return [...new Set(mentors)];
}

async function readCarried(
  db: Database,
  groupId: string,
  periodId: string,
  memberIds: readonly string[],
): Promise<CarriedMark[]> {
  if (memberIds.length === 0) return [];
  const marks = countedMarks(db, periodId, marksOfStudents(memberIds));
  const rows = await db
    .select({
      studentId: marks.studentId,
      mark: marks.mark,
      id: mentoringMeetings.id,
      number: mentoringMeetings.number,
      heldOn: mentoringMeetings.heldOn,
      topic: mentoringMeetings.topic,
      version: mentoringMeetings.version,
      name: accounts.name,
      title: accounts.title,
    })
    .from(marks)
    .innerJoin(mentoringMeetings, eq(mentoringMeetings.id, marks.meetingId))
    .innerJoin(accounts, eq(accounts.id, mentoringMeetings.savedBy))
    .where(and(marks.goesWithStudent, ne(marks.groupId, groupId)));
  return rows.map(({ studentId, mark, name, title, ...meeting }) => ({
    studentId,
    mark,
    meeting,
    mentor: mentorLabel({ name, title }),
  }));
}

async function isRegrouped(db: Database, groupId: string): Promise<boolean> {
  const [regrouped] = await db
    .select({ id: mentorGroups.id })
    .from(mentorGroups)
    .where(and(eq(mentorGroups.id, groupId), IS_REGROUPED));
  return regrouped !== undefined;
}

/** The members who came back to the group when a regrouping was cancelled. */
async function readCameBack(db: Database, groupId: string): Promise<string[]> {
  const rows = await db
    .select({ id: mentorGroupMembers.studentId })
    .from(mentorGroupMembers)
    .where(and(eq(mentorGroupMembers.groupId, groupId), cameBack(db)));
  return rows.map((row) => row.id);
}

/**
 * What the members of a group have on the lists of other mentors after a
 * regrouping, and what those mentors still have to fill in. A group no
 * regrouping in force touched has only what the new mentors of a cancelled
 * one filled in for the members who came back to it. `lines` are the members' Kelompok lama.
 */
export async function readOthersLists(
  db: Database,
  groupId: string,
  periodId: string,
  lines: readonly StoredOldGroupLine[],
  memberIds: readonly string[],
): Promise<OthersLists> {
  if (!(await isRegrouped(db, groupId))) {
    const returned = await readCameBack(db, groupId);
    const own = memberIds.filter((id) => returned.includes(id));
    const carried = await readCarried(db, groupId, periodId, own);
    return { carried, unfilled: [] };
  }
  const oldIds = [...new Set(lines.map((line) => line.groupId))];
  const [carried, saved] = await Promise.all([
    readCarried(db, groupId, periodId, memberIds),
    readSavedMeetings(db, oldIds, periodId),
  ]);
  return { carried, unfilled: unfilledMeetings(lines, saved) };
}
