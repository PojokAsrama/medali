// Sample NIMs of this file: 9989710000 to 9989710099. None is added to
// the database.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import shared from "@/ui/data-screen.module.css";
import { OWN_RECORD_NOTE } from "./own-record";
import type { ScheduledViolation } from "./violation-schedule";
import { ViolationScheduleTable } from "./violation-schedule-table";

vi.mock("./violation-actions", () => ({ cancelViolationAction: vi.fn() }));

const ANI = "00000000-0000-4000-8000-0000000000a1";

const ROW: ScheduledViolation = {
  id: "00000000-0000-4000-8000-0000000000c1",
  studentId: ANI,
  announcedAt: new Date("2026-10-12T14:00:00Z"),
  fromFile: false,
  day: "2026-10-12",
  name: "Penghuni Uji Jadwal",
  nim: "9989710001",
  dorm: "dana_rakca",
  reason: "Terlambat apel pagi",
  punishment: "warning",
  otherPunishment: "",
  enteredBy: "BAM Uji Jadwal",
};

function table(ownStudentId: string | null): string {
  return renderToStaticMarkup(
    <ViolationScheduleTable rows={[ROW]} ownStudentId={ownStudentId} />,
  );
}

describe("ViolationScheduleTable", () => {
  it("offers Batalkan on a violation of another resident, and to an account that is not a student", () => {
    for (const own of ["00000000-0000-4000-8000-0000000000b2", null]) {
      const shown = table(own);

      expect(shown).toContain(">Batalkan</button>");
      expect(shown).not.toContain(OWN_RECORD_NOTE);
    }
  });

  it("shows the account's own violation with the line in place of Batalkan, with the key in capitals too", () => {
    for (const own of [ANI, ANI.toUpperCase()]) {
      const shown = table(own);

      expect(shown).toContain("Penghuni Uji Jadwal");
      expect(shown).toContain(
        `<td><p class="${shared.detail}">${OWN_RECORD_NOTE}`,
      );
      expect(shown).not.toContain("Batalkan");
    }
  });
});

describe("the appeal time in Jadwal publikasi", () => {
  function rowOf(fromFile: boolean): string {
    return renderToStaticMarkup(
      <ViolationScheduleTable
        rows={[{ ...ROW, fromFile }]}
        ownStudentId={null}
      />,
    );
  }

  it("is told for a violation of the form, and goes through BAM for one from a file", () => {
    expect(rowOf(false)).toContain("advokasi s.d.");
    expect(rowOf(true)).toContain("Advokasi lewat BAM");
    expect(rowOf(true)).not.toContain("advokasi s.d.");
  });
});
