import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import shared from "@/ui/data-screen.module.css";
import { cancelUploadQuestion } from "./cancel-upload-form";
import { UploadHistoryPanel } from "./upload-history-panel";
import { NO_UPLOADS } from "./upload-history-table";
import { readStaffViolationParams } from "./violation-address";
import type { ShownUpload, UploadHistory } from "./violation-uploads";

vi.mock("./violation-file-actions", () => ({
  previewViolationFileAction: vi.fn(),
  saveViolationFileAction: vi.fn(),
  cancelViolationUploadAction: vi.fn(),
}));

const OPEN: ShownUpload = {
  id: "00000000-0000-4000-8000-0000000000d1",
  fileName: "pelanggaran-harian.csv",
  enteredBy: "KI Uji Riwayat",
  enteredAt: new Date("2026-12-21T12:30:00Z"),
  rows: 12,
  inForce: 11,
  cancelledAt: null,
  cancelledBy: null,
  cancelReason: "",
  cancellable: true,
};

const CANCELLED: ShownUpload = {
  ...OPEN,
  id: "00000000-0000-4000-8000-0000000000d2",
  fileName: "pelanggaran-mingguan.csv",
  inForce: 0,
  cancelledAt: new Date("2026-12-22T01:00:00Z"),
  cancelledBy: "Sisfo Uji Riwayat",
  cancelReason: "Berkas minggu yang salah",
  cancellable: false,
};

function panel(history: UploadHistory): string {
  return renderToStaticMarkup(
    <UploadHistoryPanel
      history={history}
      params={readStaffViolationParams({})}
    />,
  );
}

describe("Riwayat unggahan", () => {
  const html = panel({ rows: [OPEN, CANCELLED], matching: 2, page: 1 });

  it("lists each upload with when, who, its file and how many rows, in a box of its own", () => {
    expect(html).toContain("Riwayat unggahan");
    expect(html).toContain(`<div class="${shared.tableWrap}"><table`);
    expect(html).toContain("21 Des 2026 19:30");
    expect(html).toContain("KI Uji Riwayat");
    expect(html).toContain("Unggah berkas (pelanggaran-harian.csv)");
    expect(html).toContain("12 baris");
    expect(html).toContain("11 masih berlaku");
  });

  it("offers Batalkan only on an upload that may still be cancelled", () => {
    expect(html.match(/>Batalkan</g)).toHaveLength(1);
    expect(html).toContain("Berlaku");
  });

  it("shows a cancelled upload with who, when and its Alasan", () => {
    expect(html).toContain("Dibatalkan");
    expect(html).toContain("Sisfo Uji Riwayat");
    expect(html).toContain("Berkas minggu yang salah");
  });

  it("says when nothing was uploaded", () => {
    expect(panel({ rows: [], matching: 0, page: 1 })).toContain(NO_UPLOADS);
  });

  it("asks before cancelling every row of the file", () => {
    expect(cancelUploadQuestion("a.csv")).toContain(
      "Batalkan semua baris dari berkas a.csv?",
    );
  });
});
