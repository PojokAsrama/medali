import { describe, expect, it } from "vitest";
import { groupCode, groupName } from "./group-code";

const GROUP = {
  stage: 1,
  programCode: "D3PJK",
  entryPath: "regular",
  number: 1,
} as const;

describe("groupCode", () => {
  it("joins the Tahapan, the program code and the number", () => {
    expect(groupCode(GROUP)).toBe("KP T1-D3PJK-01");
  });

  it("marks a group of the alih program jalur with AJ", () => {
    expect(groupCode({ ...GROUP, entryPath: "transfer" })).toBe(
      "KP T1-D3PJK-AJ-01",
    );
  });

  it("writes the number with two digits", () => {
    const group = { ...GROUP, stage: 4, programCode: "ASP" };
    expect(groupCode({ ...group, number: 7 })).toBe("KP T4-ASP-07");
    expect(groupCode({ ...group, number: 12 })).toBe("KP T4-ASP-12");
  });
});

describe("groupName", () => {
  it("is the name a group was given", () => {
    expect(groupName({ ...GROUP, name: "Kelompok Garuda" })).toBe(
      "Kelompok Garuda",
    );
  });

  it("is the code while the group has no name of its own", () => {
    expect(groupName({ ...GROUP, name: null })).toBe("KP T1-D3PJK-01");
  });
});
