import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ViolationTypeRow } from "./violation-type-row";
import { ViolationTypesPanel } from "./violation-types-panel";

vi.mock("./violation-type-actions", () => ({
  addViolationTypeAction: vi.fn(),
  changeViolationTypeAction: vi.fn(),
  switchViolationTypeAction: vi.fn(),
}));

const ON: ViolationTypeRow = {
  id: "00000000-0000-4000-8000-0000000000f1",
  code: "t_makan",
  name: "Terlambat makan komando",
  level: "late",
  points: 1,
  followUp: "binsik",
  active: true,
  version: "2026-12-05T00:00:00.000Z",
};

const OFF: ViolationTypeRow = {
  ...ON,
  id: "00000000-0000-4000-8000-0000000000f2",
  code: "s_hewan",
  name: "Membawa hewan peliharaan",
  level: "medium",
  points: 15,
  followUp: "tks",
  active: false,
};

function panel(): string {
  return renderToStaticMarkup(<ViolationTypesPanel types={[ON, OFF]} />);
}

describe("ViolationTypesPanel", () => {
  it("shows each type with its level, points and follow-up", () => {
    const html = panel();

    expect(html).toContain("Jenis pelanggaran");
    expect(html).toContain("Terlambat makan komando");
    expect(html).toContain("Membawa hewan peliharaan");
    expect(html).toContain("Sedang");
    expect(html).toContain("Binsik");
    expect(html).toContain("TKS");
  });

  it("shows the Kode of each type, and asks for one in Tambah jenis", () => {
    const html = panel();

    expect(html).toContain(">Kode<");
    expect(html).toContain("t_makan");
    expect(html).toContain("s_hewan");
    expect(html).toContain('name="code"');
  });

  it("offers Nonaktifkan on a type that is on and Aktifkan on one that is off", () => {
    const html = panel();

    expect(html).toContain("Aktif<");
    expect(html).toContain("Nonaktif<");
    expect(html).toContain("Nonaktifkan");
    expect(html).toContain("Aktifkan");
  });

  it("offers Tambah jenis with the levels and follow-ups to pick", () => {
    const html = panel();

    expect(html).toContain("Tambah jenis");
    for (const word of ["Terlambat", "Ringan", "Sedang", "Berat", "UPK"]) {
      expect(html).toContain(`>${word}</option>`);
    }
  });
});
