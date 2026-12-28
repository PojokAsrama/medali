import { describe, expect, it } from "vitest";
import type { StoredOldGroupLine } from "./meeting-owner";
import { unfilledMeetings } from "./unfilled-meetings";

function line(
  studentId: string,
  groupId: string,
  lastMeeting: number,
): StoredOldGroupLine {
  const mentorName = `Pengasuh ${groupId}`;
  return { studentId, groupId, lastMeeting, mentorName, mentorTitle: "M.Si." };
}

function wordsOf(
  lines: StoredOldGroupLine[],
  saved: { groupId: string; number: number }[],
): string[] {
  return unfilledMeetings(lines, saved).map(
    (one) => `${one.groupId} ${one.number} ${one.mentor}`,
  );
}

describe("unfilledMeetings", () => {
  it("names each meeting up to the last one without a list, once for the group", () => {
    const lines = [line("ani", "a", 2), line("budi", "a", 2)];

    expect(wordsOf(lines, [{ groupId: "a", number: 1 }])).toEqual([
      "a 2 Pengasuh a, M.Si.",
    ]);
  });

  it("asks a second old group only for the meetings it had with its students", () => {
    const lines = [line("ani", "a", 2), line("ani", "b", 3)];

    expect(wordsOf(lines, [])).toEqual([
      "a 1 Pengasuh a, M.Si.",
      "a 2 Pengasuh a, M.Si.",
      "b 3 Pengasuh b, M.Si.",
    ]);
  });

  it("asks nothing of a group whose last meeting is 0", () => {
    expect(wordsOf([line("ani", "a", 0)], [])).toEqual([]);
  });
});
