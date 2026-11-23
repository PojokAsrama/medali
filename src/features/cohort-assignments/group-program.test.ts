import { describe, expect, it } from "vitest";
import { groupProgramLabel, MIXED_LABEL } from "./group-program";

const GROUP = {
  studyProgramId: 1,
  entryPath: "regular",
  programName: "D3 Pajak",
} as const;

const OWN = { studyProgramId: 1, entryPath: "regular" } as const;

describe("groupProgramLabel", () => {
  it("is the program studi of a group whose members are all of its place", () => {
    expect(groupProgramLabel({ ...GROUP, members: [OWN, OWN] })).toBe(
      "D3 Pajak",
    );
    expect(groupProgramLabel({ ...GROUP, members: [] })).toBe("D3 Pajak");
  });

  it("says Campuran for a group holding a member of another program studi or jalur", () => {
    const otherProgram = { ...OWN, studyProgramId: 2 };
    const otherPath = { ...OWN, entryPath: "transfer" } as const;

    expect(groupProgramLabel({ ...GROUP, members: [OWN, otherProgram] })).toBe(
      MIXED_LABEL,
    );
    expect(groupProgramLabel({ ...GROUP, members: [otherPath] })).toBe(
      MIXED_LABEL,
    );
  });
});
