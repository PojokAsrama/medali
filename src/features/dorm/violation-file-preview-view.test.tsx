import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import shared from "@/ui/data-screen.module.css";
import type { ViolationFilePreview } from "./violation-file-preview";
import { ViolationFilePreviewView } from "./violation-file-preview-view";

const PREVIEW: ViolationFilePreview = {
  ready: 7,
  firstRows: [
    {
      row: 2,
      idBam: "L-20261228-0001",
      nim: "4121230001",
      name: "Ani Uji",
      typeCode: "s_tamu",
      reason: "Menerima tamu ke lingkungan PKN STAN tanpa izin UPK",
      points: 15,
      punishment: "other",
      otherPunishment: "Ditindaklanjuti UPK",
      day: "2026-12-28",
      announcedAt: new Date("2026-12-28T12:30:00Z"),
    },
  ],
  skipped: 2,
  firstSkipped: [
    { row: 9, nim: "4121230009", reason: "Bukan penghuni asrama." },
    { row: 10, nim: "", reason: "Kode jenis tidak dikenali." },
  ],
};

function render(preview: ViolationFilePreview): string {
  return renderToStaticMarkup(
    <ViolationFilePreviewView name="pelanggaran.csv" preview={preview}>
      <button type="button">Simpan</button>
    </ViolationFilePreviewView>,
  );
}

describe("the preview of a violation file", () => {
  const html = render(PREVIEW);

  it("says how many rows are ready and how many are skipped", () => {
    expect(html).toContain(
      "<b>pelanggaran.csv</b>: 7 baris siap disimpan, 2 baris dilewati.",
    );
  });

  it("shows the ready rows in a table that scrolls inside its own box", () => {
    expect(html).toContain(`<div class="${shared.tableWrap}"><table`);
    expect(html).toContain("<th>id_bam</th><th>nim</th><th>nama</th>");
    expect(html).toContain("L-20261228-0001");
    expect(html).toContain("Ditindaklanjuti UPK");
    expect(html).toContain("28 Des 2026 19:30");
    expect(html).toContain("dan 6 baris lainnya.");
  });

  it("lists each skipped row with its number and why", () => {
    expect(html).toContain("Lihat baris yang dilewati");
    expect(html).toContain("Baris 9 (4121230009): Bukan penghuni asrama.");
    expect(html).toContain("Baris 10: Kode jenis tidak dikenali.");
  });

  it("shows the buttons only when a row is ready", () => {
    expect(html).toContain(">Simpan</button>");
    const none = render({ ...PREVIEW, ready: 0, firstRows: [] });
    expect(none).not.toContain(">Simpan</button>");
    expect(none).not.toContain("<table");
  });
});
