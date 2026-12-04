import { JPEG } from "@/files/file-kinds";
import { isRefusedForSize } from "@/files/sent-form-size";
import type { CleaningPhotoSide } from "./cleaning-ids";
import { RETURN_PHOTO_FAULTS } from "./return-photo";

/*
 * The photos of a proof of cleaning. Read by the camera in the browser,
 * so nothing here may take from the database code.
 */

/** The part of the file storage that keeps the photos of the proofs of cleaning. */
export const CLEANING_PHOTO_FOLDER = "cleaning-photos";

/** The name each photo of a proof of cleaning gets. */
export const CLEANING_PHOTO_FILE_NAMES: Record<CleaningPhotoSide, string> = {
  before: `foto-sebelum-pembersihan${JPEG.extension}`,
  after: `selfie-sesudah-pembersihan${JPEG.extension}`,
};

/** Where a photo of a proof of cleaning is opened. */
export function cleaningPhotoAddress(photoId: string): string {
  return `/asrama/bersih/foto/${photoId}`;
}

/**
 * What the camera says when sending a photo failed: the photo is too
 * large, or it did not reach the server or no answer came back.
 */
export function cleaningSendFault(error: unknown, form: FormData): string {
  if (isRefusedForSize(error, form)) return RETURN_PHOTO_FAULTS["too-large"];
  return "Foto tidak terkirim. Periksa koneksi internet, lalu tekan Kirim lagi.";
}

/** One photo of a proof as the screens show it. */
export interface ProofPhoto {
  id: string;
  /** When the server received it. */
  sentAt: Date;
  senderName: string;
  /** Whether its file is still kept and may be served to the one who reads it. */
  hasPhoto: boolean;
  /**
   * Whether the one who reads it may see who sent it: false shows only
   * that it was sent, and when, with no name and no picture.
   */
  isVisible: boolean;
  fileRemovedAt: Date | null;
  /** The names of the residents ticked; none for a photo before. */
  ticked: string[];
}

/** The proof of one duty: its photo before and its selfie after, each null until sent. */
export type DutyProof = Record<CleaningPhotoSide, ProofPhoto | null>;

export const NO_PROOF: DutyProof = { before: null, after: null };
