import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { mentoringMeetings } from "@/db/schema";
import { mentorLabel } from "@/ui/mentor-label";
import {
  type OldGroupLine,
  ownerOfMeeting,
  type StoredOldGroupLine,
} from "./meeting-owner";

/** A meeting a student has with a "Kelompok lama" that has no list for it. */
export interface UnfilledMeeting {
  groupId: string;
  number: number;
  /** The mentor who still has to fill it in, or a dash for a group without. */
  mentor: string;
}

function linesByStudent(
  lines: readonly StoredOldGroupLine[],
): StoredOldGroupLine[][] {
  const students = new Set(lines.map((line) => line.studentId));
  return [...students].map((id) =>
    lines.filter((line) => line.studentId === id),
  );
}

/**
 * The meetings these Kelompok lama have with their students and have no
 * list for. `saved` are the lists the groups have.
 */
export function unfilledMeetings(
  lines: readonly StoredOldGroupLine[],
  saved: readonly Pick<UnfilledMeeting, "groupId" | "number">[],
): UnfilledMeeting[] {
  const unfilled = new Map<string, UnfilledMeeting>();
  for (const own of linesByStudent(lines)) {
    for (const [number, line] of ownedMeetings(own)) {
      const { groupId, mentorName, mentorTitle } = line;
      const isSaved = saved.some(
        (one) => one.groupId === groupId && one.number === number,
      );
      if (isSaved) continue;
      const mentor =
        mentorName === null
          ? "-"
          : mentorLabel({ name: mentorName, title: mentorTitle });
      unfilled.set(`${groupId} ${number}`, { groupId, number, mentor });
    }
  }
  return [...unfilled.values()];
}

/** Each meeting one student has with a Kelompok lama, with its line. */
function ownedMeetings<Line extends OldGroupLine>(
  own: readonly Line[],
): [number, Line][] {
  const last = Math.max(0, ...own.map((line) => line.lastMeeting));
  const owned: [number, Line][] = [];
  for (let number = 1; number <= last; number += 1) {
    const owner = ownerOfMeeting(own, number);
    const line = own.find((one) => one.groupId === owner);
    if (line) owned.push([number, line]);
  }
  return owned;
}

/** The meetings of a period these groups have a list for. */
export function readSavedMeetings(
  db: Database,
  groupIds: string[],
  periodId: string,
): Promise<Pick<UnfilledMeeting, "groupId" | "number">[]> {
  if (groupIds.length === 0) return Promise.resolve([]);
  return db
    .select({
      groupId: mentoringMeetings.groupId,
      number: mentoringMeetings.number,
    })
    .from(mentoringMeetings)
    .where(
      and(
        inArray(mentoringMeetings.groupId, groupIds),
        eq(mentoringMeetings.periodId, periodId),
      ),
    );
}
