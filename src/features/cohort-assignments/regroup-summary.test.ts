import { describe, expect, it } from "vitest";
import { regroupSummary } from "./regroup-summary";

const OLD = {
  id: "old",
  name: "Lama",
  mentor: "Pengasuh Lama",
  notFilled: [2],
  studentIds: ["a", "b", "c", "d"],
};
const OTHER = { ...OLD, id: "other", name: "Lain", notFilled: [] };

describe("regroupSummary", () => {
  it("counts who goes from which group to which, and who is left out", () => {
    const { moves, withoutGroup, added } = regroupSummary(
      [OLD, { ...OTHER, studentIds: ["e"] }],
      [
        { id: "x", name: "Baru X", studentIds: ["a", "b", "e", "new"] },
        { id: "y", name: "Baru Y", studentIds: ["c"] },
      ],
    );

    expect(moves.map(({ from, to, students }) => [from, to, students])).toEqual(
      [
        ["Lama", "Baru X", 2],
        ["Lama", "Baru Y", 1],
        ["Lama", null, 1],
        ["Lain", "Baru X", 1],
        [null, "Baru X", 1],
      ],
    );
    expect(withoutGroup).toBe(1);
    expect(added).toBe(1);
  });

  it("names the old mentors whose lists are not complete, and no other", () => {
    const { missing } = regroupSummary([OLD, OTHER], []);

    expect(missing).toEqual([
      {
        groupId: "old",
        group: "Lama",
        mentor: "Pengasuh Lama",
        meetings: [2],
      },
    ]);
  });
});
