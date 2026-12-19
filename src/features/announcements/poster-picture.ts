import type { FileFault, FileRule } from "@/files/file-check";
import { JPEG } from "@/files/file-kinds";

/*
 * The picture of a poster. Read by the form in the browser, so nothing
 * here may take from the database code.
 */

const MEGABYTE = 1024 * 1024;

/** The largest picture a manager may pick, before it is made smaller. */
export const PICKED_PICTURE_MAX_BYTES = 8 * MEGABYTE;

/** The largest picture the server takes: the form makes one far smaller. */
export const SENT_PICTURE_MAX_BYTES = 2 * MEGABYTE;

/** The longest side of a kept poster: small words on it can still be read. */
export const PICTURE_MAX_SIDE = 1600;

/** What the server takes as a poster: the form sends JPEGs only. */
export const PICTURE_RULE: FileRule = {
  kinds: [JPEG],
  maxBytes: SENT_PICTURE_MAX_BYTES,
};

/** The part of the file storage that keeps the posters. */
export const PICTURE_FOLDER = "announcement-posters";

/** The name every poster gets: the name of the picked file is not kept. */
export const PICTURE_FILE_NAME = `poster${JPEG.extension}`;

/** Pictures that hold no code; each is turned into a JPEG before it is sent. */
const PICKED_KINDS = ["image/jpeg", "image/png", "image/webp"];

/** What the file chooser offers; what is picked is checked again. */
export const CHOOSER_KINDS = PICKED_KINDS.join(",");

export const NOT_A_PICTURE =
  "Berkas bukan gambar yang dapat dibaca. Pilih gambar JPG, PNG, atau WebP.";
export const PICTURE_TOO_LARGE =
  "Ukuran gambar maksimal 8 MB. Pilih gambar yang lebih kecil.";
export const NO_PICTURE = "Pilih gambar poster.";

/** What the screen says for each thing wrong with a sent poster. */
export const PICTURE_FAULTS: Record<FileFault, string> = {
  "wrong-kind": NOT_A_PICTURE,
  empty: NOT_A_PICTURE,
  "too-large": "Gambar terlalu besar. Pilih gambar lain.",
  "wrong-content": NOT_A_PICTURE,
};

/** What is wrong with a picked file, before it is made smaller, or null. */
export function pickedPictureFault(file: {
  type: string;
  size: number;
}): string | null {
  if (!PICKED_KINDS.includes(file.type)) return NOT_A_PICTURE;
  if (file.size === 0) return NOT_A_PICTURE;
  if (file.size > PICKED_PICTURE_MAX_BYTES) return PICTURE_TOO_LARGE;
  return null;
}

/**
 * The address a poster's picture opens from. It names the version of the
 * poster too, so a browser that shows the old picture asks for the new.
 */
export function pictureAddress(posterId: string, version: string): string {
  return `/pengumuman/gambar/${posterId}?versi=${encodeURIComponent(version)}`;
}
