import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HistoricalUpload } from "./historical-upload";

const PERIODS = [
  { id: "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", title: "Genap 2024/2025" },
  { id: "0b6c3f1e-2d4a-4e5f-9a8b-7c6d5e4f3a2b", title: "Ganjil 2024/2025" },
];

describe("Unggah nilai historis", () => {
  const html = renderToStaticMarkup(<HistoricalUpload periods={PERIODS} />);

  it("has its heading", () => {
    expect(html).toContain("Unggah nilai historis</h2>");
  });

  it("names the columns with the note and the limits", () => {
    expect(html).toContain(
      "Kolom: <b>nim</b>, <b>kehadiran</b>, <b>pengasuhan</b>, <b>siku</b>, <b>skpm</b>.",
    );
    expect(html).toContain(
      "Nilai 0–100, paling banyak 1 angka di belakang koma. SIKU bilangan bulat.",
    );
    expect(html).toContain("Satu berkas paling banyak 2.000 baris dan 1 MB.");
  });

  it("offers the periods given in their order, after a choice that names none", () => {
    expect(html).toContain("Periode akademik");
    const options = [...html.matchAll(/<option[^>]*>([^<]*)</g)].map(
      (match) => match[1],
    );
    expect(options).toEqual([
      "Pilih periode",
      "Genap 2024/2025",
      "Ganjil 2024/2025",
    ]);
  });

  it("offers the template as a CSV file to download", () => {
    expect(html).toContain('download="templat-nilai-historis.csv"');
    expect(html).toContain(">Unduh templat CSV</a>");
  });

  it("offers a place to pick or drop a CSV file, off until a period is picked", () => {
    expect(html).toContain("Pilih berkas CSV");
    expect(html).toContain("atau seret berkas ke sini");
    expect(html).toMatch(
      /<input type="file" accept=".csv,text\/csv"[^>]* disabled=""/,
    );
  });

  it("says so when no period has ended and stayed open, with no choice and no file to pick", () => {
    const none = renderToStaticMarkup(<HistoricalUpload periods={[]} />);

    expect(none).toContain(
      "Tidak ada periode yang sudah berakhir dan belum ditutup.",
    );
    expect(none).not.toContain("<select");
    expect(none).not.toContain('type="file"');
  });
});
