import { describe, expect, it } from "vitest";
import { moveTargetLabel, moveTargets } from "./move-member";

const DRAFT = [
  { id: "pajak-1", studyProgramId: 7, entryPath: "regular", cohortYear: 2025 },
  { id: "pajak-2", studyProgramId: 7, entryPath: "regular", cohortYear: 2025 },
  {
    id: "pajak-alih",
    studyProgramId: 7,
    entryPath: "transfer",
    cohortYear: 2025,
  },
  {
    id: "akuntansi-1",
    studyProgramId: 2,
    entryPath: "regular",
    cohortYear: 2025,
  },
  { id: "pajak-24", studyProgramId: 7, entryPath: "regular", cohortYear: 2024 },
];

describe("moveTargets", () => {
  it("offers every other group of the draft, of any program studi or jalur, in the order of the draft", () => {
    const targets = moveTargets(DRAFT, "pajak-1", 2025).map((one) => one.id);

    expect(targets).toEqual(["pajak-2", "pajak-alih", "akuntansi-1"]);
  });

  it("offers only the groups of the angkatan of the member", () => {
    const targets = moveTargets(DRAFT, "pajak-1", 2024).map((one) => one.id);

    expect(targets).toEqual(["pajak-24"]);
  });

  it("offers none when the draft has one group", () => {
    expect(moveTargets(DRAFT.slice(0, 1), "pajak-1", 2025)).toEqual([]);
  });

  it("offers none for a group that is not of the draft", () => {
    expect(moveTargets(DRAFT, "tidak-ada", 2025)).toEqual([]);
  });
});

describe("moveTargetLabel", () => {
  const shown = {
    name: null,
    cohortYear: 2026,
    entryPath: "regular" as const,
    number: 2,
    programCode: "D3AKT",
  };

  it("names the group by its code and its mentor with the gelar", () => {
    const mentor = { name: "Yuni Contoh", title: "M.Si." };

    expect(moveTargetLabel({ ...shown, mentor })).toBe(
      "KP 26-D3AKT-02 · Yuni Contoh, M.Si.",
    );
  });

  it("names a renamed group by its name, and says when it has no mentor yet", () => {
    const renamed = { ...shown, name: "Kelompok Melati", mentor: null };

    expect(moveTargetLabel(renamed)).toBe(
      "Kelompok Melati · belum ada pengasuh",
    );
  });
});
