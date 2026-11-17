import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CorrectablePenalty } from "./penalty-correction";
import { PenaltyCorrectionForm } from "./penalty-correction-form";

vi.mock("./penalty-actions", () => ({
  correctPenaltyAction: vi.fn(),
}));

const PENALTY: CorrectablePenalty = {
  id: "00000000-0000-4000-8000-000000000901",
  studentId: "00000000-0000-4000-8000-000000000902",
  name: "Mega Saragih",
  category: "light",
  level: 1,
  status: "imposed",
  day: "2026-10-12",
  description: "Terlambat mengikuti apel pagi tiga kali",
  decisionNumber: "KEP-01/UJI",
  socialWorkForms: ["grounds", "other"],
  socialWorkOther: "Membersihkan masjid",
  socialWorkPlace: "outside",
  socialWorkStartsOn: "2026-10-14",
  socialWorkEndsOn: "2026-10-20",
  recordedOn: "2026-10-13",
  hasAgency: false,
  version: 3,
};

function form(penalty: CorrectablePenalty = PENALTY): string {
  return renderToStaticMarkup(
    <PenaltyCorrectionForm penalty={penalty} onDone={() => undefined} />,
  );
}

describe("PenaltyCorrectionForm", () => {
  it("shows the student, Kategori and Jenjang as fixed, and sends them only as they are kept", () => {
    const shown = form();

    expect(shown).toContain("<b>Mega Saragih</b>");
    expect(shown).toContain("<b>Ringan</b>");
    expect(shown).toContain("<b>Jenjang pertama</b>");
    expect(shown).toContain(`type="hidden" name="id" value="${PENALTY.id}"`);
    expect(shown).toContain('type="hidden" name="version" value="3"');
    expect(shown).toContain(
      `type="hidden" name="studentId" value="${PENALTY.studentId}"`,
    );
    expect(shown).toContain('type="hidden" name="category" value="light"');
    expect(shown).toContain('type="hidden" name="level" value="1"');
    expect(shown).not.toContain('type="radio"');
  });

  it("fills in Tanggal pelanggaran up to the day it was recorded, Uraian and Nomor keputusan", () => {
    const shown = form();

    expect(shown).toMatch(
      /type="date" max="2026-10-13"[^>]*name="day" value="2026-10-12"/,
    );
    expect(shown).toContain(
      ">Terlambat mengikuti apel pagi tiga kali</textarea>",
    );
    expect(shown).toMatch(/name="decisionNumber"[^>]*value="KEP-01\/UJI"/);
    expect(shown).toContain(">Simpan</button>");
  });

  it("fills in the kerja sosial, with when it ends", () => {
    const shown = form();

    expect(shown).toMatch(/checked="" value="grounds"/);
    expect(shown).toMatch(/checked="" value="other"/);
    expect(shown).toMatch(
      /name="socialWorkOther"[^>]*value="Membersihkan masjid"/,
    );
    expect(shown).toMatch(/<option value="outside" selected="">/);
    expect(shown).toMatch(
      /type="date" min="2026-10-12"[^>]*name="socialWorkStart" value="2026-10-14"/,
    );
    expect(shown).toContain("Selesai pada 20 Okt 2026.");
  });
});
