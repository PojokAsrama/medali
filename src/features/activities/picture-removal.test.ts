import { describe, expect, it } from "vitest";
import { pictureRemovedWords } from "./picture-removal";

const AT = new Date("2362-04-01T03:00:00Z");

describe("what a card says once its picture was removed", () => {
  it("says nothing while the picture is kept", () => {
    expect(pictureRemovedWords(null, null)).toBeNull();
  });

  it("says why a picture that was no longer needed went", () => {
    expect(pictureRemovedWords(AT, "validated")).toBe(
      "Foto dihapus setelah divalidasi",
    );
    expect(pictureRemovedWords(AT, "clarification_closed")).toBe(
      "Foto dihapus setelah klarifikasi ditutup",
    );
    expect(pictureRemovedWords(AT, "clarification_decided")).toBe(
      "Lampiran dihapus setelah klarifikasi diputuskan",
    );
  });

  it("keeps saying when a picture removed as old proof went", () => {
    expect(pictureRemovedWords(AT, null)).toBe(
      "Berkas sudah dihapus pada 1 Apr 2362.",
    );
  });
});
