import { describe, expect, it } from "vitest";
import {
  type AssignmentFacts,
  chosenStage,
  type ListedStage,
  stageRows,
} from "./cohort-rows";

function facts(more: Partial<AssignmentFacts>): AssignmentFacts {
  return { stage: 1, status: "draft", members: 60, ...more };
}

describe("stageRows", () => {
  it("lists the four Tahapan from Penanaman to Pematangan, each not formed while it has no penetapan", () => {
    const rows = stageRows([{ stage: 1, students: 68 }], []);

    expect(rows).toEqual([
      { stage: 1, students: 68, status: null },
      { stage: 2, students: 0, status: null },
      { stage: 3, students: 0, status: null },
      { stage: 4, students: 0, status: null },
    ]);
  });

  it("counts for a penetapan that is not fixed the students who wait", () => {
    const rows = stageRows(
      [{ stage: 2, students: 70 }],
      [facts({ stage: 2, status: "submitted" })],
    );

    expect(rows[1]).toEqual({ stage: 2, students: 70, status: "submitted" });
  });

  it("counts for a fixed penetapan the members of its groups", () => {
    const rows = stageRows(
      [{ stage: 3, students: 2 }],
      [facts({ stage: 3, status: "fixed", members: 60 })],
    );

    expect(rows[2]).toEqual({ stage: 3, students: 60, status: "fixed" });
  });

  it("gives each Tahapan its own penetapan", () => {
    const rows = stageRows(
      [
        { stage: 1, students: 5 },
        { stage: 4, students: 9 },
      ],
      [facts({ stage: 4, status: "cancelled" })],
    );

    expect(rows.map((row) => row.status)).toEqual([
      null,
      null,
      null,
      "cancelled",
    ]);
    expect(rows.map((row) => row.students)).toEqual([5, 0, 0, 9]);
  });
});

describe("chosenStage", () => {
  const rows: ListedStage[] = stageRows([], []);

  it("gives the Tahapan asked for", () => {
    expect(chosenStage(rows, 3)?.stage).toBe(3);
  });

  it("gives Penanaman when none is asked or the one asked is not listed", () => {
    expect(chosenStage(rows, null)?.stage).toBe(1);
    expect(chosenStage(rows, 9)?.stage).toBe(1);
  });

  it("gives none for an empty list", () => {
    expect(chosenStage([], 2)).toBeNull();
  });
});
