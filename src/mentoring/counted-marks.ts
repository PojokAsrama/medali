import {
  and,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  not,
  type SQL,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "@/db/connect";
import {
  mentorGroupMembers,
  mentorGroupPastMembers,
  mentorGroups,
  mentoringAttendance,
  mentoringMeetings,
} from "@/db/schema";
import { IS_OLD_GROUP, IS_REGROUPED, isCancelledNew } from "./old-group";

/**
 * A group whose marks go with its students to the group they are in now:
 * a "Kelompok lama", and one a cancelled regrouping had formed.
 */
const GOES_WITH_STUDENT = sql<boolean>`(${IS_OLD_GROUP} or ${isCancelledNew(mentorGroups)})`;

/**
 * A mark of the group the student is in now, else of one a regrouping
 * took them out of: they may have left another one by hand before.
 */
const FIRST_CHOICE = sql`case
  when ${mentorGroupMembers.studentId} is not null then 0
  when ${mentorGroupPastMembers.studentId} is not null then 1
  else 2
end`;

/**
 * Nothing for a mark on the list of a regrouped group, else its group: a
 * student moved by hand from one group to another keeps the marks of
 * both, also for the same meeting.
 */
const COUNTED_APART = sql`case when not ${IS_REGROUPED} then ${mentorGroups.id} end`;

/**
 * A mark of a cancelled new group while the student has one for the same
 * meeting on the list of any group that was not cancelled.
 */
function givesWay(db: Database): SQL | undefined {
  const mark = alias(mentoringAttendance, "other_mark");
  const meeting = alias(mentoringMeetings, "other_meeting");
  const group = alias(mentorGroups, "other_group");
  const otherMark = db
    .select({ one: sql`1` })
    .from(mark)
    .innerJoin(meeting, eq(meeting.id, mark.meetingId))
    .innerJoin(group, eq(group.id, meeting.groupId))
    .where(
      and(
        eq(mark.studentId, mentoringAttendance.studentId),
        eq(meeting.periodId, mentoringMeetings.periodId),
        eq(meeting.number, mentoringMeetings.number),
        not(isCancelledNew(group)),
      ),
    );
  return and(isCancelledNew(mentorGroups), exists(otherMark));
}

/**
 * The marks that count of each student in a period, as a table to join. A
 * regrouping can leave a student with two marks for one meeting, on the
 * lists of two mentors, and then one counts: that of the group they are
 * in now, then of the one a regrouping took them out of, and then the one
 * saved last. A mark of a cancelled new group counts only while there is
 * no other for the meeting. `ofStudents` narrows the students read.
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
    .leftJoin(
      mentorGroupPastMembers,
      and(
        eq(mentorGroupPastMembers.studentId, mentoringAttendance.studentId),
        eq(mentorGroupPastMembers.groupId, mentoringMeetings.groupId),
        isNotNull(mentorGroupPastMembers.regroupedIn),
      ),
    )
    .where(
      and(
        eq(mentoringMeetings.periodId, periodId),
        ofStudents,
        sql`not (${givesWay(db)})`,
      ),
    )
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
