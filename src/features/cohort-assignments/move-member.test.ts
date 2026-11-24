import { describe, expect, it } from "vitest";
import { moveTargets } from "./move-member";

const DRAFT = [
  { id: "pajak-1", studyProgramId: 7, entryPath: "regular" },
  { id: "pajak-2", studyProgramId: 7, entryPath: "regular" },
  { id: "pajak-alih", studyProgramId: 7, entryPath: "transfer" },
  { id: "akuntansi-1", studyProgramId: 2, entryPath: "regular" },
];

describe("moveTargets", () => {
  it("offers every other group of the draft, of any program studi or jalur, in the order of the draft", () => {
    const targets = moveTargets(DRAFT, "pajak-1").map((one) => one.id);

    expect(targets).toEqual(["pajak-2", "pajak-alih", "akuntansi-1"]);
  });

  it("offers none when the draft has one group", () => {
    expect(moveTargets(DRAFT.slice(0, 1), "pajak-1")).toEqual([]);
  });

  it("offers none for a group that is not of the draft", () => {
    expect(moveTargets(DRAFT, "tidak-ada")).toEqual([]);
  });
});
