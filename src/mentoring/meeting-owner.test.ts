import { describe, expect, it } from "vitest";
import {
  membersWithMeeting,
  type OldGroupLine,
  ownerOfMeeting,
} from "./meeting-owner";

function line(
  groupId: string,
  lastMeeting: number,
  studentId = "ani",
): OldGroupLine {
  return { studentId, groupId, lastMeeting };
}

describe("ownerOfMeeting", () => {
  it("gives every meeting of a student without a Kelompok lama to the group of now", () => {
    expect([1, 2, 3, 4].map((n) => ownerOfMeeting([], n))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it("gives the old group its meetings up to the last, and the group of now the others", () => {
    const lines = [line("old", 2)];

    expect([1, 2, 3].map((n) => ownerOfMeeting(lines, n))).toEqual([
      "old",
      "old",
      null,
    ]);
  });

  it("gives the old group nothing when its last meeting is 0", () => {
    expect(ownerOfMeeting([line("old", 0)], 1)).toBeNull();
  });

  it("gives each of two old groups the meetings after those of the one before", () => {
    const lines = [line("first", 1), line("second", 3)];

    expect([1, 2, 3, 4].map((n) => ownerOfMeeting(lines, n))).toEqual([
      "first",
      "second",
      "second",
      null,
    ]);
  });
});

describe("membersWithMeeting", () => {
  const members = [{ id: "ani" }, { id: "budi" }];
  const lines = [line("old", 2)];

  function idsOf(id: string, isOld: boolean, number: number): string[] {
    const group = { id, isOld };
    const own = membersWithMeeting(members, lines, group, number);
    return own.map((member) => member.id);
  }

  it("leaves out of the new group who has the meeting with the old one, and takes who had no group", () => {
    expect(idsOf("new", false, 1)).toEqual(["budi"]);
    expect(idsOf("new", false, 3)).toEqual(["ani", "budi"]);
  });

  it("keeps the old group to its own members, up to its last meeting", () => {
    expect(idsOf("old", true, 2)).toEqual(["ani"]);
    expect(idsOf("old", true, 3)).toEqual([]);
  });
});
