import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FollowUpUpload } from "./follow-up-upload";
import { violationTemplateCsv } from "./violation-file-columns";
import { ViolationInputPanel } from "./violation-input-panel";
import { ViolationUpload } from "./violation-upload";

vi.mock("./violation-file-actions", () => ({
  previewViolationFileAction: vi.fn(),
  saveViolationFileAction: vi.fn(),
  cancelViolationUploadAction: vi.fn(),
}));

vi.mock("./follow-up-actions", () => ({
  previewFollowUpFileAction: vi.fn(),
  saveFollowUpFileAction: vi.fn(),
  closeFollowUpAction: vi.fn(),
}));

describe("Unggah tindak lanjut mingguan", () => {
  it("names its columns, with its own template", () => {
    const html = renderToStaticMarkup(<FollowUpUpload />);

    expect(html).toContain("Unggah tindak lanjut mingguan");
    expect(html).toContain(
      "Kolom: <b>id_bam</b>, <b>nim</b>, <b>tindak_lanjut</b>, <b>tanggal_laksana</b>, <b>status</b>.",
    );
    expect(html).toContain('download="templat-tindak-lanjut-mingguan.csv"');
  });
});

describe("Unggah berkas of Pelanggaran", () => {
  const html = renderToStaticMarkup(<ViolationUpload />);

  it("names the columns, with a note on them and the limits", () => {
    expect(html).toContain(
      "Kolom: <b>id_bam</b>, <b>nim</b>, <b>kode_jenis</b>, <b>tanggal</b>, <b>diumumkan</b>, <b>poin</b>, <b>tindak_lanjut</b>.",
    );
    expect(html).toContain("kode_jenis: Kode pada Jenis pelanggaran.");
    expect(html).toContain("Satu berkas paling banyak 1.000 baris dan 1 MB.");
  });

  it("offers the template as a CSV file to download", () => {
    expect(html).toContain('download="templat-pelanggaran-asrama.csv"');
    expect(html).toContain(">Unduh templat CSV</a>");
  });

  it("offers a place to pick or drop a CSV file", () => {
    expect(html).toContain('accept=".csv,text/csv"');
    expect(html).toContain("Pilih berkas CSV");
    expect(html).toContain("atau seret berkas ke sini");
  });
});

describe("ViolationInputPanel", () => {
  it("offers the form and Unggah berkas, the form first", () => {
    const html = renderToStaticMarkup(
      <ViolationInputPanel form={<p>Formulir uji</p>} />,
    );

    expect(html).toContain(">Formulir</button>");
    expect(html).toContain(">Unggah berkas</button>");
    expect(html).toContain("Formulir uji");
  });
});

describe("violationTemplateCsv", () => {
  it("holds the column titles and one made-up violation", () => {
    expect(violationTemplateCsv().split("\n")).toEqual([
      "id_bam,nim,kode_jenis,tanggal,diumumkan,poin,tindak_lanjut",
      "L-20261228-0001,4121239999,r_apel,2026-12-28,2026-12-28 19:30,5,TKS",
      "",
    ]);
  });
});
