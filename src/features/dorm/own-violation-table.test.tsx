import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OwnViolationTable } from "./own-violation-table";
import type { OwnViolation } from "./own-violations";

vi.mock("./appeal-actions", () => ({
  sendViolationAppealAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  unstable_rethrow: vi.fn(),
}));

// 10:00 on campus on 14 October 2026.
const NOW = new Date("2026-10-14T03:00:00Z");

const ROW: OwnViolation = {
  id: "00000000-0000-4000-8000-0000000000d1",
  day: "2026-10-09",
  studentId: "00000000-0000-4000-8000-0000000000d2",
  name: "Penghuni Uji Rekam",
  nim: "9900990601",
  dorm: "dana_rakca",
  reason: "Terlambat apel pagi",
  points: null,
  punishment: "warning",
  otherPunishment: "",
  announcedAt: new Date("2026-10-09T14:00:00Z"),
  fromFile: false,
  appeal: null,
  reduced: false,
  cleared: false,
  reductionReason: "",
  followUp: null,
  ownAppeal: null,
};

describe("Rekam jejak pelanggaran saya", () => {
  it("shows a reduced violation as Dikurangi with its reason", () => {
    const shown = renderToStaticMarkup(
      <OwnViolationTable
        rows={[
          {
            ...ROW,
            reduced: true,
            reductionReason: "Terbukti sedang izin resmi.",
          },
        ]}
        now={NOW}
      />,
    );

    expect(shown).toContain(">Dikurangi</span>");
    expect(shown).toContain("Terbukti sedang izin resmi.");
    expect(shown).not.toContain("Naik ke Pengelola");
  });

  it("says which follow-up was not carried out and the day it was held, with nothing to press", () => {
    const followUp = { heldDay: "2026-10-11", closedAt: null };
    const row = { ...ROW, punishment: "direct_action" as const, followUp };
    const shown = renderToStaticMarkup(
      <OwnViolationTable rows={[row]} now={NOW} />,
    );

    expect(shown).toContain("Binsik belum dilaksanakan · Minggu, 11 Okt 2026");
    expect(shown).not.toContain("Sudah dilaksanakan");
  });

  it("shows a violation that still counts as Naik ke Pengelola", () => {
    const shown = renderToStaticMarkup(
      <OwnViolationTable rows={[ROW]} now={NOW} />,
    );

    expect(shown).toContain(">Naik ke Pengelola</span>");
    expect(shown).not.toContain("Dikurangi");
  });

  it("shows an old violation as Belum berjenis, and a typed one with its points", () => {
    const shown = renderToStaticMarkup(
      <OwnViolationTable
        rows={[
          ROW,
          { ...ROW, id: "00000000-0000-4000-8000-0000000000d9", points: 15 },
        ]}
        now={NOW}
      />,
    );

    expect(shown).toContain(">Belum berjenis</span>");
    expect(shown).toContain('data-title="Poin">15</td>');
  });

  it("offers Ajukan advokasi for a violation of the form only; one from a file says it goes through BAM", () => {
    const hourAgo = new Date(NOW.getTime() - 60 * 60 * 1000);
    const shownOf = (fromFile: boolean) =>
      renderToStaticMarkup(
        <OwnViolationTable
          rows={[{ ...ROW, announcedAt: hourAgo, fromFile }]}
          now={NOW}
        />,
      );

    expect(shownOf(false)).toContain("Ajukan advokasi");
    expect(shownOf(false)).toContain(">Masa advokasi</span>");
    expect(shownOf(true)).not.toContain("Ajukan advokasi");
    expect(shownOf(true)).toContain("Advokasi lewat BAM");
    expect(shownOf(true)).toContain(">Masa advokasi BAM</span>");
    expect(shownOf(true)).toContain("poin dihitung mulai");
  });
});
