import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import shared from "@/ui/data-screen.module.css";
import type { HistoricalFilePreview } from "./historical-file-preview";
import { HistoricalFilePreviewView } from "./historical-file-preview-view";

const PREVIEW: HistoricalFilePreview = {
  ready: 8,
  firstRows: [
    {
      row: 2,
      nim: "4121230001",
      name: "Ani Uji",
      parts: { attendance: 85.5, mentoring: 80, siku: 70, skpm: 75 },
      grade: { complete: true, final: 77.6, letter: "B", passes: true },
    },
    {
      row: 3,
      nim: "4121230002",
      name: "Budi Uji",
      parts: { attendance: null, mentoring: 80, siku: 70, skpm: 75 },
      grade: { complete: false },
    },
  ],
  skipped: 1,
  firstSkipped: [
    {
      row: 9,
      nim: "4121230404",
      reason: "NIM tidak ada dalam data mahasiswa.",
    },
  ],
  duplicates: 2,
};

function render(preview: HistoricalFilePreview): string {
  return renderToStaticMarkup(
    <HistoricalFilePreviewView name="nilai-lama.csv" preview={preview}>
      <button type="button">Simpan</button>
    </HistoricalFilePreviewView>,
  );
}

describe("the preview of a historical grade file", () => {
  const html = render(PREVIEW);

  it("says how many rows are ready, skipped, and how many NIM are ganda", () => {
    expect(html).toContain(
      "<b>nilai-lama.csv</b>: 8 baris siap disimpan, 1 baris dilewati, 2 NIM ganda (dipakai baris terakhir).",
    );
  });

  it("shows the first rows with each part, Nilai akhir and Huruf, or Belum lengkap", () => {
    expect(html).toContain("<th>Nilai akhir</th><th>Huruf</th>");
    expect(html).toContain(
      "<td>85,5</td><td>80</td><td>70</td><td>75</td><td>77,6</td>",
    );
    expect(html).toContain(">B<");
    expect(html).toContain(
      "<td>-</td><td>80</td><td>70</td><td>75</td><td>Belum lengkap</td><td>-</td>",
    );
    expect(html).toContain("dan 6 baris lainnya.");
  });

  it("puts the rows in a box that scrolls sideways on a phone", () => {
    expect(html).toContain(`<div class="${shared.tableWrap}"><table`);
  });

  it("lists the skipped rows with their number and reason", () => {
    expect(html).toContain("Lihat baris yang dilewati");
    expect(html).toContain(
      "Baris 9 (4121230404): NIM tidak ada dalam data mahasiswa.",
    );
  });

  it("shows the buttons only when a row is ready", () => {
    expect(html).toContain("Simpan</button>");
    expect(render({ ...PREVIEW, ready: 0, firstRows: [] })).not.toContain(
      "Simpan</button>",
    );
  });
});
