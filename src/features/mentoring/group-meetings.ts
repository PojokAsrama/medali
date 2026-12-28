import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  mentorGroupMembers,
  mentorGroupPastMembers,
  mentoringAttendance,
  mentoringMeetings,
  students,
} from "@/db/schema";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import type { StoredMark, StoredMeeting } from "./meetings-overview";

/** A member as an attendance list names them. */
export interface GroupMember {
  id: string;
  name: string;
  nim: string;
  /** "Kelas akademik". Null for a student without one. */
  className: string | null;
}

const MEMBER = {
  id: students.id,
  name: students.name,
  nim: students.nim,
  className: students.className,
};

/**
 * The members of a group an attendance list holds, by name: those who
 * are Aktif today. A member on Cuti or Non aktif is not listed.
 */
export function listActiveMembers(
  db: Database,
  groupId: string,
): Promise<GroupMember[]> {
  return db
    .select(MEMBER)
    .from(mentorGroupMembers)
    .innerJoin(students, eq(students.id, mentorGroupMembers.studentId))
    .where(and(eq(mentorGroupMembers.groupId, groupId), ACTIVE_MEMBER))
    .orderBy(asc(students.name), asc(students.nim));
}

/**
 * The members a "Kelompok lama" held when it was formed anew, by name, as
 * far as they are Aktif today.
 */
export function listOldMembers(
  db: Database,
  groupId: string,
): Promise<GroupMember[]> {
  return db
    .select(MEMBER)
    .from(mentorGroupPastMembers)
    .innerJoin(students, eq(students.id, mentorGroupPastMembers.studentId))
    .where(
      and(
        eq(mentorGroupPastMembers.groupId, groupId),
        isNotNull(mentorGroupPastMembers.regroupedIn),
        ACTIVE_MEMBER,
      ),
    )
    .orderBy(asc(students.name), asc(students.nim));
}

/** The meetings of a group in one period whose list is saved, by number. */
export function readMeetings(
  db: Database,
  groupId: string,
  periodId: string,
): Promise<StoredMeeting[]> {
  return db
    .select({
      id: mentoringMeetings.id,
      number: mentoringMeetings.number,
      heldOn: mentoringMeetings.heldOn,
      topic: mentoringMeetings.topic,
      version: mentoringMeetings.version,
    })
    .from(mentoringMeetings)
    .where(
      and(
        eq(mentoringMeetings.groupId, groupId),
        eq(mentoringMeetings.periodId, periodId),
      ),
    )
    .orderBy(asc(mentoringMeetings.number));
}

/** Every mark saved for these meetings, of members of today or not. */
export function readMarks(
  db: Database,
  meetingIds: string[],
): Promise<StoredMark[]> {
  if (meetingIds.length === 0) return Promise.resolve([]);
  return db
    .select()
    .from(mentoringAttendance)
    .where(inArray(mentoringAttendance.meetingId, meetingIds));
}
