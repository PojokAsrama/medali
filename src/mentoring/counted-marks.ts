import { and, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  mentorGroupMembers,
  mentorGroups,
  mentoringAttendance,
  mentoringMeetings,
} from "@/db/schema";
import { NOT_ENDED } from "./group-in-force";
import { IS_OLD_GROUP, IS_REGROUPED } from "./old-group";

/**
 * A group whose marks go with its students to the group they are in now:
 * a "Kelompok lama", and one a cancelled regrouping had formed.
 */
const GOES_WITH_STUDENT = sql<boolean>`(${IS_OLD_GROUP} or (${mentorGroups.formedIn} is not null and ${mentorGroups.endedAt} is not null))`;

/** A mark of the group the student is in now, else one of a group that still counts. */
const FIRST_CHOICE = sql`case
  when ${mentorGroupMembers.studentId} is not null then 0
  when ${NOT_ENDED} or ${IS_OLD_GROUP} then 1
  else 2
end`;

/**
 * Nothing for a mark on the list of a regrouped group, else its group: a
 * student moved by hand from one group to another keeps the marks of
 * both, also for the same meeting.
 */
const COUNTED_APART = sql`case when not ${IS_REGROUPED} then ${mentorGroups.id} end`;

/**
 * The marks that count of each student in a period, as a table to join. A
 * regrouping can leave a student with two marks for one meeting, on the
 * lists of two mentors, and then one counts: that of the group they are
 * in now, then one of a group in force or a "Kelompok lama", and then the
 * one saved last. `ofStudents` narrows the students read.
 */
export function countedMarks(
  db: Database,
  periodId: string,
  ofStudents?: SQL | undefined,
) {
  return db
    .selectDistinctOn(
      [mentoringAttendance.studentId, mentoringMeetings.number, COUNTED_APART],
      {
        studentId: mentoringAttendance.studentId,
        number: mentoringMeetings.number,
        mark: mentoringAttendance.mark,
        meetingId: mentoringMeetings.id,
        groupId: mentoringMeetings.groupId,
        goesWithStudent: GOES_WITH_STUDENT.as("goes_with_student"),
      },
    )
    .from(mentoringAttendance)
    .innerJoin(
      mentoringMeetings,
      eq(mentoringMeetings.id, mentoringAttendance.meetingId),
    )
    .innerJoin(mentorGroups, eq(mentorGroups.id, mentoringMeetings.groupId))
    .leftJoin(
      mentorGroupMembers,
      and(
        eq(mentorGroupMembers.studentId, mentoringAttendance.studentId),
        eq(mentorGroupMembers.groupId, mentoringMeetings.groupId),
      ),
    )
    .where(and(eq(mentoringMeetings.periodId, periodId), ofStudents))
    .orderBy(
      mentoringAttendance.studentId,
      mentoringMeetings.number,
      COUNTED_APART,
      FIRST_CHOICE,
      desc(mentoringMeetings.savedAt),
    )
    .as("counted_marks");
}

/** Marks of these students only. */
export function marksOfStudents(studentIds: readonly string[]): SQL {
  return inArray(mentoringAttendance.studentId, [...studentIds]);
}
