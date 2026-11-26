import type { SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import { keepFile } from "@/files/keep-file";
import type { Parsed } from "@/parsed";
import { RETURN_PHOTO_NOT_KEPT } from "./return-messages";
import { RETURN_PHOTO_FAULTS, RETURN_PHOTO_RULE } from "./return-photo";

/*
 * Keeping the photo of a report of leaving or of a return, which both
 * take the same photo of the camera.
 */

/**
 * Puts a photo in `folder` of the file storage. A storage that fails or
 * cannot be reached is not an error to pass on: the resident is told to
 * try again, and the cause is logged, which names no person and no key.
 */
export async function keepReportPhoto(
  store: FileStore,
  folder: string,
  photo: SentFile,
): Promise<Parsed<string>> {
  try {
    const kept = await keepFile(store, folder, photo, RETURN_PHOTO_RULE);
    if (!kept.ok) {
      return { ok: false, error: RETURN_PHOTO_FAULTS[kept.fault] };
    }
    return { ok: true, value: kept.key };
  } catch (error) {
    console.error("A report photo was not kept.", error);
    return RETURN_PHOTO_NOT_KEPT;
  }
}

/**
 * Removes a kept photo that got no report. When the storage fails here
 * too the send is not made to fail for it: the photo stays, unreachable
 * by anyone, and the log says which one.
 */
export async function dropReportPhoto(
  store: FileStore,
  photoKey: string,
): Promise<void> {
  try {
    await store.remove(photoKey);
  } catch (error) {
    console.error(`The kept photo ${photoKey} has no report.`, error);
  }
}
