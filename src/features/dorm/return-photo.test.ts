import { describe, expect, it } from "vitest";
import { reportSendFault } from "./return-photo";

function reportForm(): FormData {
  const form = new FormData();
  form.set("leaveId", "a");
  form.set("photo", new Blob([new Uint8Array(10)]), "foto.jpg");
  return form;
}

describe("reportSendFault", () => {
  it("says the photo is too large when the send is refused for its size", () => {
    const refused = new Error("Body exceeded 4400000 limit.");

    expect(reportSendFault(refused, reportForm(), "return")).toBe(
      "Ukuran foto maksimal 2 MB. Ambil foto lagi.",
    );
  });

  it("asks to check the connection for any other failure, naming the button of the report", () => {
    const failed = new TypeError("Failed to fetch");

    expect(reportSendFault(failed, reportForm(), "return")).toBe(
      "Laporan tidak terkirim. Periksa koneksi internet, lalu tekan Kirim laporan kembali lagi.",
    );
    expect(reportSendFault(failed, reportForm(), "departure")).toBe(
      "Laporan tidak terkirim. Periksa koneksi internet, lalu tekan Kirim laporan keluar lagi.",
    );
  });
});
