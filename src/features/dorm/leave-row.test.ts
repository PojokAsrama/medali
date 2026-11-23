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
