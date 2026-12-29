import { describe, expect, it } from "vitest";
import { type KeptLeave, rowOfLeave } from "./leave-row";

const LEAVE: KeptLeave = {
  id: "izin-uji",
  kind: "outing",
  startsAt: new Date("2026-10-14T12:30:00Z"),
  endsAt: new Date("2026-10-14T15:00:00Z"),
  specialReason: null,
  purpose: "Belanja",
  destination: "Pasar",
  contact: "081200000000",
  status: "submitted",
  decisionNote: "",
  fileKey: "leave-attachments/uji",
  fileName: "bukti.jpg",
  fileContentType: "image/jpeg",
  fileSize: 2048,
  fileRemovedAt: null,
  photosRemovedAt: null,
};

describe("rowOfLeave", () => {
  it("shows the picture of a request whose picture is kept", () => {
    expect(rowOfLeave(LEAVE, []).attachment).not.toBeNull();
  });

  it("shows no picture when the request names one that was never kept", () => {
    expect(rowOfLeave({ ...LEAVE, fileKey: null }, []).attachment).toBeNull();
  });

  it("shows no picture for a request sent before one was asked for", () => {
    const before = {
      ...LEAVE,
      fileKey: null,
      fileName: null,
      fileContentType: null,
      fileSize: null,
    };
    expect(rowOfLeave(before, []).attachment).toBeNull();
  });
});

describe("the removal notes of a request", () => {
  const REMOVED_AT = new Date("2026-10-15T03:00:00Z");

  it("says why the picture was removed, in place of the picture", () => {
    const cases = [
      ["approved", "Lampiran dihapus setelah izin disetujui"],
      ["completed", "Lampiran dihapus setelah izin disetujui"],
      ["rejected", "Lampiran dihapus setelah izin ditolak"],
      ["cancelled", "Lampiran dihapus setelah izin dibatalkan"],
    ] as const;

    for (const [status, words] of cases) {
      const row = rowOfLeave(
        { ...LEAVE, status, fileRemovedAt: REMOVED_AT },
        [],
      );

      expect(row.attachment).toBeNull();
      expect(row.attachmentRemoved).toBe(words);
    }
  });

  it("says the photos were removed after an on-time return", () => {
    const row = rowOfLeave(
      { ...LEAVE, status: "completed", photosRemovedAt: REMOVED_AT },
      [],
    );

    expect(row.photosRemoved).toBe("Foto dihapus setelah kembali tepat waktu");
  });

  it("says nothing while the pictures are kept", () => {
    const row = rowOfLeave(LEAVE, []);

    expect(row.attachmentRemoved).toBeNull();
    expect(row.photosRemoved).toBeNull();
  });
});
