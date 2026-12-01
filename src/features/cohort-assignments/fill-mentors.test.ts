import { describe, expect, it } from "vitest";
import { fillEmptyMentors, type GroupToFill } from "./fill-mentors";

const PAJAK = "Jurusan Pajak";
const AKUNTANSI = "Jurusan Akuntansi";

function group(programName: string, mentorId: string | null = null) {
  return { programName, mentorId };
}

function free(id: string, unit: string | null) {
  return { id, unit, heldCohortYears: [] };
}

function mentorIds(groups: GroupToFill[]): (string | null)[] {
  return groups.map((one) => one.mentorId);
}

describe("fillEmptyMentors", () => {
  it("gives each empty group the first unused mentor of its jurusan", () => {
    const pool = [
      free("akuntansi-1", AKUNTANSI),
      free("pajak-1", PAJAK),
      free("pajak-2", PAJAK),
    ];
    const groups = [
      group("D3 Pajak"),
      group("D3 Pajak"),
      group("D3 Akuntansi"),
    ];

    expect(mentorIds(fillEmptyMentors(groups, pool))).toEqual([
      "pajak-1",
      "pajak-2",
      "akuntansi-1",
    ]);
  });

  it("takes the first unused mentor of any unit when none of the jurusan is left", () => {
    const pool = [
      free("upk", "Unit Pembangunan Karakter"),
      free("pajak-1", PAJAK),
      free("tanpa-unit", null),
    ];
    const groups = [group("D3 Pajak"), group("D3 Pajak"), group("D3 Pajak")];

    expect(mentorIds(fillEmptyMentors(groups, pool))).toEqual([
      "pajak-1",
      "upk",
      "tanpa-unit",
    ]);
  });

  it("leaves a mentor already chosen alone, and gives that mentor to no other group", () => {
    const pool = [free("pajak-1", PAJAK), free("pajak-2", PAJAK)];
    const groups = [group("D3 Pajak"), group("D3 Pajak", "pajak-1")];

    expect(mentorIds(fillEmptyMentors(groups, pool))).toEqual([
      "pajak-2",
      "pajak-1",
    ]);
  });

  it("keeps a chosen mentor who is not in the pool", () => {
    const groups = [group("D3 Pajak", "di-luar")];

    expect(mentorIds(fillEmptyMentors(groups, []))).toEqual(["di-luar"]);
  });

  it("gives no mentor who holds a group in force, of any angkatan", () => {
    const pool = [
      { id: "pajak-sibuk", unit: PAJAK, heldCohortYears: [2026] },
      {
        id: "upk-sibuk",
        unit: "Unit Pembangunan Karakter",
        heldCohortYears: [2025],
      },
      free("pajak-1", PAJAK),
    ];
    const groups = [group("D3 Pajak"), group("D3 Pajak")];

    expect(mentorIds(fillEmptyMentors(groups, pool))).toEqual([
      "pajak-1",
      null,
    ]);
  });

  it("leaves the groups empty that the pool has no mentor left for", () => {
    const pool = [free("pajak-1", PAJAK)];
    const groups = [group("D3 Pajak"), group("D3 Pajak")];

    expect(mentorIds(fillEmptyMentors(groups, pool))).toEqual([
      "pajak-1",
      null,
    ]);
  });

  it("keeps everything else of a group, and does not change what it was given", () => {
    const groups = [{ ...group("D3 Pajak"), id: "kelompok-1", number: 1 }];

    const filled = fillEmptyMentors(groups, [free("pajak-1", PAJAK)]);

    expect(filled).toEqual([
      {
        id: "kelompok-1",
        number: 1,
        programName: "D3 Pajak",
        mentorId: "pajak-1",
      },
    ]);
    expect(groups[0]?.mentorId).toBe(null);
  });
});
