// Sample NIMs of this file: 9982150400 to 9982150499.
import { describe, expect, it } from "vitest";
import {
  BAD_FOLLOW_UP_STATUS,
  BAD_HELD_DAY,
  type FollowUpFacts,
  followUpFileRows,
  followUpIdBams,
  followUpPreviewOf,
  MARKED_BEFORE,
  type NamedViolation,
  OTHER_FOLLOW_UP,
  OTHER_STUDENT,
  OWN_FOLLOW_UP,
  REDUCED_VIOLATION,
  readFollowUpFile,
  UNKNOWN_HELD_FOLLOW_UP,
  UNKNOWN_VIOLATION,
} from "./follow-up-file";
import { followUpTemplateCsv } from "./follow-up-file-columns";
import { REPEATED_IN_FILE } from "./violation-file";

// 00:30 on campus on 28 December 2026.
const NOW = new Date("2026-12-27T17:30:00Z");

const VIOLATION: NamedViolation = {
  id: "v-1",
  studentId: "s-1",
  nim: "9982150401",
  name: "Ani Uji",
  reason: "Terlambat apel",
  day: "2026-12-24",
  punishment: "tks",
  isReduced: false,
  isCleared: false,
  isMarked: false,
};

function factsWith(more: Partial<NamedViolation> = {}): FollowUpFacts {
  return {
    violations: new Map([["L-1", { ...VIOLATION, ...more }]]),
    ownStudentId: null,
    now: NOW,
  };
}

const GOOD = "L-1,9982150401,TKS,2026-12-26,belum";

function rowsOf(text: string, facts = factsWith()) {
  const lines = readFollowUpFile(text);
  if (!lines.ok) throw new Error(lines.error);
  return followUpFileRows(lines.value, facts);
}

function reasonOf(line: string, facts = factsWith()) {
  return rowsOf(line, facts).skipped[0]?.reason;
}

describe("a weekly follow-up file", () => {
  it("makes a row ready with the name, the violation and the day held", () => {
    expect(rowsOf(GOOD)).toEqual({
      ready: [
        {
          row: 1,
          idBam: "L-1",
          violationId: "v-1",
          nim: "9982150401",
          name: "Ani Uji",
          reason: "Terlambat apel",
          day: "2026-12-24",
          followUp: "tks",
          heldDay: "2026-12-26",
        },
      ],
      skipped: [],
    });
  });

  it("follows the titles in any order, and takes tindak_lanjut and status in capitals or not", () => {
    const rows = rowsOf(
      "status,nim,id_bam,tanggal_laksana,tindak_lanjut\nBelum,9982150401,L-1,2026-12-27,binsik",
      factsWith({ punishment: "direct_action" }),
    );

    expect(rows.ready[0]).toMatchObject({
      followUp: "direct_action",
      heldDay: "2026-12-27",
    });
  });

  it.each([
    ["L-9,9982150401,TKS,2026-12-26,belum", UNKNOWN_VIOLATION],
    [",9982150401,TKS,2026-12-26,belum", UNKNOWN_VIOLATION],
    ["L-1,9982150402,TKS,2026-12-26,belum", OTHER_STUDENT],
    ["L-1,9982150401,UPK,2026-12-26,belum", UNKNOWN_HELD_FOLLOW_UP],
    ["L-1,9982150401,Binsik,2026-12-26,belum", OTHER_FOLLOW_UP],
    ["L-1,9982150401,TKS,2026-12-23,belum", BAD_HELD_DAY],
    ["L-1,9982150401,TKS,2026-12-29,belum", BAD_HELD_DAY],
    ["L-1,9982150401,TKS,26/12/2026,belum", BAD_HELD_DAY],
    ["L-1,9982150401,TKS,2026-12-26,sudah", BAD_FOLLOW_UP_STATUS],
    ["L-1,9982150401,TKS,2026-12-26,", BAD_FOLLOW_UP_STATUS],
  ])("skips %s with its reason", (line, reason) => {
    expect(reasonOf(line)).toBe(reason);
  });

  it("takes the day of the violation and today as the day held", () => {
    for (const day of ["2026-12-24", "2026-12-28"]) {
      const line = `L-1,9982150401,TKS,${day},belum`;
      expect(rowsOf(line).ready).toHaveLength(1);
    }
  });

  it("skips a violation marked before, reduced, or of the account's own student", () => {
    expect(reasonOf(GOOD, factsWith({ isMarked: true }))).toBe(MARKED_BEFORE);
    expect(reasonOf(GOOD, factsWith({ isReduced: true }))).toBe(
      REDUCED_VIOLATION,
    );
    expect(reasonOf(GOOD, { ...factsWith(), ownStudentId: "s-1" })).toBe(
      OWN_FOLLOW_UP,
    );
  });

  it("skips the second row of one violation", () => {
    const rows = rowsOf(`${GOOD}\n${GOOD}`);

    expect(rows.ready).toHaveLength(1);
    expect(rows.skipped).toEqual([
      { row: 2, nim: "9982150401", reason: REPEATED_IN_FILE },
    ]);
  });

  it("refuses a file without one of its columns", () => {
    expect(readFollowUpFile("id_bam,nim\nL-1,9982150401").ok).toBe(false);
  });

  it("looks each id_bam up once, without an empty one or one too long", () => {
    const lines = readFollowUpFile(
      `${GOOD}\n${GOOD}\n,9982150401,TKS,2026-12-26,belum\n${"x".repeat(65)},9982150401,TKS,2026-12-26,belum`,
    );

    expect(lines.ok && followUpIdBams(lines.value)).toEqual(["L-1"]);
  });
});

describe("followUpPreviewOf", () => {
  it("counts every row and shows the first ones", () => {
    const ready = Array.from({ length: 9 }, (_, place) => ({
      row: place + 1,
      idBam: `L-${place}`,
      violationId: `v-${place}`,
      nim: "9982150401",
      name: "Ani Uji",
      reason: "Terlambat apel",
      day: "2026-12-24",
      followUp: "tks" as const,
      heldDay: "2026-12-26",
    }));

    const preview = followUpPreviewOf({ ready, skipped: [] });

    expect(preview.ready).toBe(9);
    expect(preview.firstRows).toHaveLength(6);
    expect(preview.skipped).toBe(0);
  });
});

describe("followUpTemplateCsv", () => {
  it("holds the column titles and one made-up row", () => {
    expect(followUpTemplateCsv().split("\n")).toEqual([
      "id_bam,nim,tindak_lanjut,tanggal_laksana,status",
      "L-20261228-0001,4121239999,TKS,2027-01-02,belum",
      "",
    ]);
  });
});
