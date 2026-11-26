import type { FileFault, FileRule } from "@/files/file-check";
import { JPEG } from "@/files/file-kinds";
import { isRefusedForSize } from "@/files/sent-form-size";

/*
 * The photo of a report of a return from leave. Read by the camera in
 * the browser, so nothing here may take from the database code.
 */

const MEGABYTE = 1024 * 1024;

/**
 * The largest photo the server takes. The camera on the page makes one
 * far smaller, and a sent form may hold no more than the app's limit for
 * every form.
 */
export const RETURN_PHOTO_MAX_BYTES = 2 * MEGABYTE;

/**
 * What the server takes as the photo of a report. The camera on the page
 * draws what it sees as a JPEG, so that is the one kind.
 */
export const RETURN_PHOTO_RULE: FileRule = {
  kinds: [JPEG],
  maxBytes: RETURN_PHOTO_MAX_BYTES,
};

/** The part of the file storage that keeps the photos of the reports. */
export const RETURN_PHOTO_FOLDER = "return-photos";

/** The name every report photo gets. */
export const RETURN_PHOTO_FILE_NAME = `foto-lapor-kembali${JPEG.extension}`;

const NOT_A_PHOTO = "Foto tidak terbaca. Ambil foto lagi dengan kamera.";

/** What the screen says for each thing wrong with a sent photo. */
export const RETURN_PHOTO_FAULTS: Record<FileFault, string> = {
  "wrong-kind": NOT_A_PHOTO,
  empty: NOT_A_PHOTO,
  "too-large": "Ukuran foto maksimal 2 MB. Ambil foto lagi.",
  "wrong-content": NOT_A_PHOTO,
};

/** The part of the file storage that keeps the photos of leaving the dorm. */
export const DEPARTURE_PHOTO_FOLDER = "departure-photos";

/** The name every photo of leaving the dorm gets. */
export const DEPARTURE_PHOTO_FILE_NAME = `foto-lapor-keluar${JPEG.extension}`;

/** A report taken with the camera: of leaving the dorm, or of a return. */
export type ReportKind = "departure" | "return";

/** What the camera of each report says, and the name its photo is sent under. */
export const REPORT_CAMERA_WORDS: Record<
  ReportKind,
  { send: string; preview: string; fileName: string }
> = {
  departure: {
    send: "Kirim laporan keluar",
    preview: "Pratinjau foto lapor keluar",
    fileName: DEPARTURE_PHOTO_FILE_NAME,
  },
  return: {
    send: "Kirim laporan kembali",
    preview: "Pratinjau foto lapor kembali",
    fileName: RETURN_PHOTO_FILE_NAME,
  },
};

/**
 * What the camera says when sending a report failed: the photo is too
 * large, or the report did not reach the server or no answer came back.
 */
export function reportSendFault(
  error: unknown,
  form: FormData,
  kind: ReportKind,
): string {
  if (isRefusedForSize(error, form)) return RETURN_PHOTO_FAULTS["too-large"];
  const button = REPORT_CAMERA_WORDS[kind].send;
  return `Laporan tidak terkirim. Periksa koneksi internet, lalu tekan ${button} lagi.`;
}
