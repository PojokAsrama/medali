import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OWN_RECORD_NOTE } from "./own-record";
import { readStaffViolationParams } from "./violation-address";
import type { ViolationProposal } from "./violation-proposal";
import type { ViolationProposals } from "./violation-proposals";
import { ANNOUNCED_WHEN, NOTHING_PROPOSED } from "./violation-proposals-form";
import { ViolationProposalsPanel } from "./violation-proposals-panel";

vi.mock("./violation-proposal-actions", () => ({
  scheduleViolationProposalsAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));

const COUNT = "00000000-0000-4000-8000-0000000000c1";
const ANI = "00000000-0000-4000-8000-0000000000a1";
const BEA = "00000000-0000-4000-8000-0000000000b1";
const LIST_KEY = "00000000-0000-4000-8000-0000000000f1";

const LATE: ViolationProposal = {
  countId: COUNT,
  studentId: ANI,
  name: "Ani Uji Usulan",
  nim: "9990091801",
  dorm: "cipta_bakti",
  day: "2026-10-12",
  activityName: "Sholat Maghrib berjamaah",
  mark: "late",
  typeId: "00000000-0000-4000-8000-0000000000d1",
  typeName: "Terlambat ibadah komando",
  points: 1,
};
const ABSENT: ViolationProposal = {
  ...LATE,
  studentId: BEA,
  name: "Bea Uji Usulan",
  nim: "9990091802",
  mark: "absent",
  typeName: "Tidak mengikuti kegiatan ibadah komando",
  points: 5,
};

function panel(
  proposals: ViolationProposals,
  ownStudentId: string | null = null,
): string {
  return renderToStaticMarkup(
    <ViolationProposalsPanel
      proposals={proposals}
      params={readStaffViolationParams({ jadwal: "2" })}
      newListId={LIST_KEY}
      ownStudentId={ownStudentId}
    />,
  );
}

const BOTH = { rows: [LATE, ABSENT], matching: 2, page: 1 };

describe("Usulan otomatis", () => {
  it("shows the resident, the activity with its day, the mark, the type and its points", () => {
    const shown = panel(BOTH);

    for (const words of [
      "Usulan otomatis",
      "Ani Uji Usulan",
      "9990091801",
      "Sholat Maghrib berjamaah",
      "12 Okt 2026",
      "Terlambat ibadah komando",
      "Tidak mengikuti kegiatan ibadah komando",
    ]) {
      expect(shown).toContain(words);
    }
    expect(shown).toContain('<td data-title="Presensi">Telat</td>');
    expect(shown).toContain('<td data-title="Presensi">Tidak hadir</td>');
    expect(shown).toContain('<td data-title="Poin">5</td>');
  });

  it("ticks nothing at first, so Jadwalkan is off, and offers Pilih semua", () => {
    const shown = panel(BOTH);

    expect(shown).toContain(`name="proposal" value="${COUNT}/${ANI}"`);
    expect(shown).toContain(`name="proposal" value="${COUNT}/${BEA}"`);
    expect(shown).not.toContain('checked=""');
    expect(shown).toContain("Pilih semua di halaman ini");
    expect(shown).toMatch(/<button[^>]*disabled=""[^>]*>Jadwalkan \(0\)/);
  });

  it("sends its key and Jenis hukuman, with the choices of the form above it, and says when they are announced", () => {
    const shown = panel(BOTH);

    expect(shown).toContain(`name="id" value="${LIST_KEY}"`);
    expect(shown).toContain('name="punishment" value="direct_action"');
    for (const words of [
      "Penindakan langsung",
      "Teguran",
      "TKS",
      "Hukuman lainnya",
    ]) {
      expect(shown).toContain(`>${words}</option>`);
    }
    expect(shown).not.toContain("Klarifikasi ke BAM");
    expect(shown).toContain(ANNOUNCED_WHEN);
    expect(ANNOUNCED_WHEN).toContain("pukul 19.45");
  });

  it("gives the account's own mark no tick, but the line that another decides", () => {
    const shown = panel(BOTH, BEA);

    expect(shown).toContain(OWN_RECORD_NOTE);
    expect(shown).not.toContain(`value="${COUNT}/${BEA}"`);
    expect(shown).toContain(`value="${COUNT}/${ANI}"`);
  });

  it("offers no Pilih semua when the only mark is the account's own", () => {
    const own = { rows: [LATE], matching: 1, page: 1 };

    expect(panel(own, ANI)).not.toContain("Pilih semua");
  });

  it("says when there is nothing to schedule, with no button", () => {
    const shown = panel({ rows: [], matching: 0, page: 1 });

    expect(shown).toContain(NOTHING_PROPOSED);
    expect(shown).not.toContain("<button");
  });

  it("steps to its next page and keeps the other lists where they are", () => {
    const shown = panel({ ...BOTH, matching: 21 });

    expect(shown).toMatch(/href="[^"]*jadwal=2[^"]*usulan=2/);
  });
});
