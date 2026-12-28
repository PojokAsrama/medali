import { and, eq, ne } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { accounts, mentorGroups, mentoringMeetings } from "@/db/schema";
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

/**
 * What the members of a group have on the lists of other mentors after a
 * regrouping, and what those mentors still have to fill in. Nothing for a
 * group no regrouping touched. `lines` are the members' Kelompok lama.
 */
export async function readOthersLists(
  db: Database,
  groupId: string,
  periodId: string,
  lines: readonly StoredOldGroupLine[],
  memberIds: readonly string[],
): Promise<OthersLists> {
  const [regrouped] = await db
    .select({ id: mentorGroups.id })
    .from(mentorGroups)
    .where(and(eq(mentorGroups.id, groupId), IS_REGROUPED));
  if (!regrouped) return { carried: [], unfilled: [] };
  const oldIds = [...new Set(lines.map((line) => line.groupId))];
  const [carried, saved] = await Promise.all([
    readCarried(db, groupId, periodId, memberIds),
    readSavedMeetings(db, oldIds, periodId),
  ]);
  return { carried, unfilled: unfilledMeetings(lines, saved) };
}
