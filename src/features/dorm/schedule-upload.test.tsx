import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { parseActivity } from "./activity-input";
import type { ComparedActivity } from "./schedule-comparison";
import { schedulePreviewOf } from "./schedule-file-preview";
import { SchedulePreviewView } from "./schedule-preview-view";
import { ScheduleUpload } from "./schedule-upload";
import { SENT_ROUTINE } from "./test-activities";

vi.mock("./schedule-file-actions", () => ({
  previewScheduleFileAction: vi.fn(),
  saveScheduleFileAction: vi.fn(),
}));

describe("Unggah jadwal", () => {
  it("names its columns, with its own template and the limits", () => {
    const html = renderToStaticMarkup(<ScheduleUpload />);

    expect(html).toContain(
      "Kolom: <b>kode_kegiatan</b>, <b>nama</b>, <b>kategori</b>, <b>hari</b>, <b>mulai</b>, <b>selesai</b>, <b>lokasi</b>, <b>agama</b>, <b>berlaku_mulai</b>, <b>berlaku_sampai</b>, <b>tanpa_kegiatan</b>.",
    );
    expect(html).toContain('download="templat-jadwal-harian.csv"');
    expect(html).toContain("Satu berkas paling banyak 1.000 baris dan 1 MB.");
  });
});

describe("the preview of a schedule file", () => {
  const parsed = parseActivity(SENT_ROUTINE);
  if (!parsed.ok) throw new Error(parsed.error);
  const input = { ...parsed.value, daysOff: ["2027-01-01"] };
  const compared: ComparedActivity[] = [
    { row: 2, code: "a", name: "Apel", outcome: { result: "new", input } },
    {
      row: 3,
      code: "b",
      name: "Senam",
      outcome: {
        result: "changed",
        id: "b",
        input,
        hasNewValues: true,
        changes: [{ what: "Lokasi", before: "-", after: "Aula" }],
      },
    },
    { row: 4, code: "c", name: "Belajar", outcome: { result: "same" } },
    {
      row: 5,
      code: "",
      name: "",
      outcome: { result: "skipped", reason: "kode_kegiatan kosong." },
    },
  ];

  function shown(activities: ComparedActivity[]): string {
    return renderToStaticMarkup(
      <SchedulePreviewView
        name="jadwal.csv"
        preview={schedulePreviewOf(activities)}
      >
        <button type="button">Simpan uji</button>
      </SchedulePreviewView>,
    );
  }

  it("shows each activity with its row, its result, and what is new, what changes or why it is skipped", () => {
    const html = shown(compared);

    expect(html).toContain("1 baru, 1 diubah, 1 tidak berubah, 1 dilewati.");
    expect(html).toMatch(
      /Baru<\/span>.*Setiap hari, 05:30–06:15.*Apel · Lapangan uji · Semua agama.*Hari tanpa kegiatan: 1 Jan 2027/,
    );
    expect(html).toMatch(/Diubah<\/span>.*Lokasi: - → Aula/);
    expect(html).toContain("Tidak berubah</span>");
    expect(html).toMatch(
      /<td>5<\/td>.*Dilewati<\/span>.*kode_kegiatan kosong\./,
    );
    expect(html).toContain("Simpan uji");
  });

  it("offers nothing to save when nothing is new or changed", () => {
    const html = shown(compared.slice(2));

    expect(html).toContain("Tidak ada yang perlu disimpan.");
    expect(html).not.toContain("Simpan uji");
  });
});
