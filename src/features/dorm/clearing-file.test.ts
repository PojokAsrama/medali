// Sample NIMs of this file: 9982150800 to 9982150899.
import { describe, expect, it } from "vitest";
import {
  type AppealedViolation,
  acceptedReason,
  BAD_ACCEPTED_AT,
  CLEARED_BEFORE,
  type ClearingFacts,
  clearingFileRows,
  clearingIdBams,
  clearingPreviewOf,
  NOT_IN_MEDALI,
  NOT_YET_ANNOUNCED,
  OWN_CLEARING,
  REDUCED_BEFORE,
  readClearingFile,
} from "./clearing-file";
import { clearingTemplateCsv } from "./clearing-file-columns";
import { REPEATED_IN_FILE } from "./violation-file";

// 08:00 on campus on 30 December 2026.
const NOW = new Date("2026-12-30T01:00:00Z");

const VIOLATION: AppealedViolation = {
  id: "v-1",
  studentId: "s-1",
  nim: "9982150801",
  name: "Ani Uji",
  reason: "Terlambat apel",
  day: "2026-12-28",
  fromFile: true,
  punishment: "tks",
  announcedAt: new Date("2026-12-28T22:30:00+07:00"),
  cancelledAt: null,
  reducedAt: null,
  removedAt: null,
  clearedAt: null,
};

function factsWith(more: Partial<AppealedViolation> = {}): ClearingFacts {
  return {
    violations: new Map([["L-1", { ...VIOLATION, ...more }]]),
    ownStudentId: null,
    now: NOW,
  };
}

const GOOD = "L-1,2026-12-29 20:15";

function rowsOf(text: string, facts = factsWith()) {
  const lines = readClearingFile(text);
  if (!lines.ok) throw new Error(lines.error);
  return clearingFileRows(lines.value, facts);
}

function reasonOf(line: string, facts = factsWith()) {
  return rowsOf(line, facts).skipped[0]?.reason;
}

describe("a file of accepted appeals", () => {
  it("makes a row ready with the resident, the violation and when it was accepted", () => {
    expect(rowsOf(GOOD)).toEqual({
      ready: [
        {
          row: 1,
          idBam: "L-1",
          violationId: "v-1",
          nim: "9982150801",
          name: "Ani Uji",
          reason: "Terlambat apel",
          day: "2026-12-28",
          acceptedAt: new Date("2026-12-29T13:15:00Z"),
        },
      ],
      skipped: [],
    });
  });

  it("reads the columns by their titles, in any order, and its own template", () => {
    const swapped = "diterima_pada,id_bam\n2026-12-29 20:15,L-1";
    expect(rowsOf(swapped).ready).toMatchObject([{ row: 2, idBam: "L-1" }]);
    const template = readClearingFile(clearingTemplateCsv());
    expect(template.ok && template.value).toHaveLength(1);
  });

  it("skips one not in Medali, naming it by its id_bam", () => {
    expect(rowsOf("L-9,2026-12-29 20:15").skipped).toEqual([
      { row: 1, nim: "L-9", reason: NOT_IN_MEDALI },
    ]);
  });

  it("skips the second row of one id_bam, and the account's own", () => {
    const twice = rowsOf(`${GOOD}\n${GOOD}`);
    expect(twice.ready).toHaveLength(1);
    expect(twice.skipped).toMatchObject([{ row: 2, reason: REPEATED_IN_FILE }]);
    expect(reasonOf(GOOD, { ...factsWith(), ownStudentId: "s-1" })).toBe(
      OWN_CLEARING,
    );
  });

  it("skips one cleared or reduced already, or not announced yet", () => {
    expect(reasonOf(GOOD, factsWith({ clearedAt: NOW }))).toBe(CLEARED_BEFORE);
    expect(reasonOf(GOOD, factsWith({ reducedAt: NOW }))).toBe(REDUCED_BEFORE);
    const later = new Date("2026-12-30T22:30:00+07:00");
    expect(reasonOf(GOOD, factsWith({ announcedAt: later }))).toBe(
      NOT_YET_ANNOUNCED,
    );
  });

  it.each([
    "",
    "29-12-2026 20:15",
    "2026-12-29",
    "2026-12-29 25:00",
    "2026-12-28 22:29",
    "2026-12-30 08:01",
  ])("skips a row accepted at %j", (acceptedAt) => {
    expect(reasonOf(`L-1,${acceptedAt}`)).toBe(BAD_ACCEPTED_AT);
  });

  it("takes the announcement itself and the moment of the upload", () => {
    expect(rowsOf("L-1,2026-12-28 22:30").ready).toHaveLength(1);
    expect(rowsOf("L-1,2026-12-30 08:00").ready).toHaveLength(1);
  });

  it("looks each possible id_bam up once", () => {
    const line = (idBam: string) => ({ row: 1, idBam, acceptedAt: "" });
    expect(
      clearingIdBams([
        line("L-1"),
        line("L-1"),
        line(""),
        line("x".repeat(500)),
      ]),
    ).toEqual(["L-1"]);
  });

  it("counts every row in the preview and keeps when BAM accepted it as the reason", () => {
    expect(clearingPreviewOf(rowsOf(`${GOOD}\nL-9,x`))).toMatchObject({
      ready: 1,
      skipped: 1,
    });
    const reason = acceptedReason(new Date("2026-12-29T13:15:00Z"));
    expect(reason).toContain("Advokasi diterima di BAM pada");
    expect(reason).toContain("20:15");
  });
});
