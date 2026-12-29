import { describe, expect, it } from "vitest";
import type { AttendanceStatus } from "./attendance-status";
import type { ClarificationStatus } from "./clarification-reasons";
import {
  allAttachmentsQuestion,
  allPhotosQuestion,
  attachmentQuestion,
  attachmentsRemovedWords,
  mayRemoveAttachment,
  mayRemovePhoto,
  photoQuestion,
  photosRemovedWords,
  removeAllAttachmentsWords,
  removeAllPhotosWords,
} from "./removable-proofs";

const FILE = { name: "surat.pdf", isPdf: true, facts: "PDF · 12 KB" };

describe("mayRemovePhoto", () => {
  it("offers to remove the photo of a validated attendance that still has it", () => {
    expect(mayRemovePhoto({ status: "valid", hasPhoto: true })).toBe(true);
  });

  it("does not offer it once the photo is gone or not kept here", () => {
    expect(mayRemovePhoto({ status: "valid", hasPhoto: false })).toBe(false);
  });

  it.each<AttendanceStatus>(["waiting", "rejected", "dispensation"])(
    "does not offer it for an attendance that is %s",
    (status) => {
      expect(mayRemovePhoto({ status, hasPhoto: true })).toBe(false);
    },
  );
});

describe("mayRemoveAttachment", () => {
  it("offers to remove the attachment of an accepted clarification that still has it", () => {
    expect(mayRemoveAttachment({ status: "accepted", file: FILE })).toBe(true);
  });

  it("does not offer it once the attachment is gone or not kept here", () => {
    expect(mayRemoveAttachment({ status: "accepted", file: null })).toBe(false);
  });

  it.each<ClarificationStatus>(["submitted", "rejected"])(
    "does not offer it for a clarification that is %s",
    (status) => {
      expect(mayRemoveAttachment({ status, file: FILE })).toBe(false);
    },
  );
});

describe("photoQuestion", () => {
  it("names the student and says the photo cannot be brought back", () => {
    expect(photoQuestion("Mahasiswa Uji")).toBe(
      "Hapus foto presensi Mahasiswa Uji?\nFoto yang dihapus tidak dapat dikembalikan.",
    );
  });
});

describe("the words of removing every validated photo", () => {
  it("count the photos on the button, in the question and in the message", () => {
    expect(removeAllPhotosWords(1200)).toBe(
      "Hapus semua foto tervalidasi (1.200)",
    );
    expect(allPhotosQuestion(3)).toBe(
      "Hapus 3 foto presensi yang sudah divalidasi?\nFoto yang dihapus tidak dapat dikembalikan.",
    );
    expect(photosRemovedWords(3)).toBe("3 foto dihapus.");
  });
});

describe("attachmentQuestion", () => {
  it("names the student and says the attachment cannot be brought back", () => {
    expect(attachmentQuestion("Mahasiswa Uji")).toBe(
      "Hapus lampiran klarifikasi Mahasiswa Uji?\nLampiran yang dihapus tidak dapat dikembalikan.",
    );
  });
});

describe("the words of removing every accepted attachment", () => {
  it("count the attachments on the button, in the question and in the message", () => {
    expect(removeAllAttachmentsWords(1200)).toBe(
      "Hapus semua lampiran diterima (1.200)",
    );
    expect(allAttachmentsQuestion(2)).toBe(
      "Hapus 2 lampiran klarifikasi yang sudah diterima?\nLampiran yang dihapus tidak dapat dikembalikan.",
    );
    expect(attachmentsRemovedWords(2)).toBe("2 lampiran dihapus.");
  });
});
