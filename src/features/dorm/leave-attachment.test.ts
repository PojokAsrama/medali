import { describe, expect, it } from "vitest";
import { pickedAttachmentFault } from "./leave-attachment";

const MEGABYTE = 1024 * 1024;
const MISSING = "Lampirkan gambar data dukung (JPG atau PNG).";
const WRONG_KIND = "Lampiran harus berupa gambar JPG atau PNG.";
const TOO_LARGE = "Ukuran lampiran maksimal 4 MB.";

describe("pickedAttachmentFault", () => {
  it.each(["foto.jpg", "foto.jpeg", "FOTO.JPG", "foto.png", "foto.PNG"])(
    "takes %s up to 4 MB",
    (name) => {
      expect(pickedAttachmentFault({ name, size: 1 })).toBeNull();
      expect(pickedAttachmentFault({ name, size: 4 * MEGABYTE })).toBeNull();
    },
  );

  it("asks for a picture when none was picked, or an empty one", () => {
    expect(pickedAttachmentFault(null)).toBe(MISSING);
    expect(pickedAttachmentFault({ name: "foto.jpg", size: 0 })).toBe(MISSING);
  });

  it.each(["surat.pdf", "gambar.gif", "gambar.svg", "foto.heic", "foto"])(
    "refuses %s: only JPG and PNG are taken",
    (name) => {
      expect(pickedAttachmentFault({ name, size: 10 })).toBe(WRONG_KIND);
    },
  );

  it("refuses a picture one byte over 4 MB", () => {
    expect(
      pickedAttachmentFault({ name: "foto.png", size: 4 * MEGABYTE + 1 }),
    ).toBe(TOO_LARGE);
  });
});
