import { and, eq, inArray, ne, or } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  mentorGroupMembers,
  mentorGroups,
  mentoringAttendance,
  mentoringMeetings,
  students,
} from "@/db/schema";
import { ACTIVE_MEMBER } from "./active-member";
import { cameBack } from "./came-back";
import { countedMarks } from "./counted-marks";
import { IS_REGROUPED } from "./old-group";

/** A meeting of a period a group has a list for. */
interface FilledMeeting {
  groupId: string;
  number: number;
}

function readOwn(
  db: Database,
  groupIds: readonly string[],
  periodId: string,
): Promise<FilledMeeting[]> {
  return db
    .select({
      groupId: mentoringMeetings.groupId,
      number: mentoringMeetings.number,
    })
    .from(mentoringMeetings)
    .where(
      and(
        inArray(mentoringMeetings.groupId, [...groupIds]),
        eq(mentoringMeetings.periodId, periodId),
      ),
    );
}

/**
 * The meetings the Aktif members of these groups bring from the lists of
 * the group a regrouping took them out of, or of one it formed and that
 * was cancelled.
 */
function readBrought(
  db: Database,
  groupIds: readonly string[],
  periodId: string,
): Promise<FilledMeeting[]> {
  const membersOfThese = db
    .select({ id: mentorGroupMembers.studentId })
    .from(mentorGroupMembers)
    .innerJoin(mentorGroups, eq(mentorGroups.id, mentorGroupMembers.groupId))
    .innerJoin(students, eq(students.id, mentorGroupMembers.studentId))
    .where(
      and(
        inArray(mentorGroupMembers.groupId, [...groupIds]),
        or(IS_REGROUPED, cameBack(db)),
        ACTIVE_MEMBER,
      ),
    );
  const marks = countedMarks(
    db,
    periodId,
    inArray(mentoringAttendance.studentId, membersOfThese),
  );
  return db
    .selectDistinct({
      groupId: mentorGroupMembers.groupId,
      number: marks.number,
    })
    .from(marks)
    .innerJoin(
      mentorGroupMembers,
      eq(mentorGroupMembers.studentId, marks.studentId),
    )
    .where(
      and(marks.goesWithStudent, ne(marks.groupId, mentorGroupMembers.groupId)),
    );
}

/**
 * How many meetings of the period each group has filled in: on its own
 * lists, and for a group of a regrouping also on those its members bring
 * with them. A group with none is not in the answer.
 */
export async function readFilledMeetings(
  db: Database,
  groupIds: readonly string[],
  periodId: string,
): Promise<Map<string, number>> {
  const [own, brought] = await Promise.all([
    readOwn(db, groupIds, periodId),
    readBrought(db, groupIds, periodId),
  ]);
  const numbers = new Map<string, Set<number>>();
  for (const { groupId, number } of [...own, ...brought]) {
    const filled = numbers.get(groupId) ?? new Set<number>();
    numbers.set(groupId, filled.add(number));
  }
  return new Map([...numbers].map(([id, filled]) => [id, filled.size]));
}
