// Sample NIMs of this file: 9990090400 to 9990090499. None is added to
// the database.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OWN_RECORD_NOTE } from "./own-record";
import type { UntypedViolation } from "./untyped-violation";
import {
  NOTHING_UNTYPED,
  UntypedViolationsTable,
} from "./untyped-violations-table";
import type { ViolationTypeRow } from "./violation-type-row";

vi.mock("./violation-type-actions", () => ({
  setViolationTypeAction: vi.fn(),
}));

const ANI = "00000000-0000-4000-8000-0000000000a1";

const ROW: UntypedViolation = {
  id: "00000000-0000-4000-8000-0000000000c1",
  studentId: ANI,
  day: "2026-10-12",
  name: "Penghuni Uji Belum Berjenis",
  nim: "9990090401",
  dorm: "cipta_bakti",
  reason: "Terlambat apel pagi",
};

const TYPE: ViolationTypeRow = {
  id: "00000000-0000-4000-8000-0000000000f1",
  code: "t_apel",
  name: "Terlambat apel dan/atau pengecekan",
  level: "late",
  points: 1,
  followUp: "binsik",
  active: true,
  version: "2026-12-05T00:00:00.000Z",
};

function table(rows: UntypedViolation[], ownStudentId: string | null) {
  return renderToStaticMarkup(
    <UntypedViolationsTable
      rows={rows}
      types={[TYPE]}
      ownStudentId={ownStudentId}
    />,
  );
}

describe("UntypedViolationsTable", () => {
  it("shows the typed reason and offers the types that are on, by level", () => {
    const html = table([ROW], null);

    expect(html).toContain("Terlambat apel pagi");
    expect(html).toContain('label="Terlambat"');
    expect(html).toContain("Terlambat apel dan/atau pengecekan · 1 poin");
    expect(html).toContain("Simpan jenis");
  });

  it("offers no pick on the account's own violation", () => {
    const html = table([ROW], ANI);

    expect(html).not.toContain("Simpan jenis");
    expect(html).toContain(OWN_RECORD_NOTE);
  });

  it("says when every violation has a type", () => {
    expect(table([], null)).toContain(NOTHING_UNTYPED);
  });
});
