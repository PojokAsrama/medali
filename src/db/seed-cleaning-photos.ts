import { and, eq, isNull } from "drizzle-orm";
import {
  CLEANING_PHOTO_FILE_NAMES,
  CLEANING_PHOTO_FOLDER,
} from "@/features/dorm/cleaning-photo";
import { RETURN_PHOTO_RULE } from "@/features/dorm/return-photo";
import type { FileStore } from "@/files/file-store";
import { keepFile } from "@/files/keep-file";
import type { Database } from "./connect";
import { samplePhotoBytes } from "./sample-attendance-photo";
import { dormCleaningPhotos } from "./schema";
import { inSmallGroups } from "./seed-return-photos";

async function addSampleCleaningPhoto(
  db: Database,
  store: FileStore,
  photo: { id: string; side: "before" | "after" },
): Promise<void> {
  const kept = await keepFile(
    store,
    CLEANING_PHOTO_FOLDER,
    { name: CLEANING_PHOTO_FILE_NAMES[photo.side], bytes: samplePhotoBytes() },
    RETURN_PHOTO_RULE,
  );
  if (!kept.ok) {
    throw new Error(`The sample cleaning photo was refused: ${kept.fault}.`);
  }
  await db
    .update(dormCleaningPhotos)
    .set({ photoKey: kept.key })
    .where(eq(dormCleaningPhotos.id, photo.id));
}

/**
 * Gives the drawn sample picture, which has no person in it, to every
 * photo of a proof of cleaning without a file that was not removed as
 * old proof, and says how many got one. That is the sample proofs alone:
 * the photo a resident sends is kept before it is saved. Each gets a copy
 * of its own. Run a second time it finds none left. It is for sample data
 * only, so it is never run on the campus server.
 */
export async function addSampleCleaningPhotos(
  db: Database,
  store: FileStore,
): Promise<number> {
  const without = await db
    .select({ id: dormCleaningPhotos.id, side: dormCleaningPhotos.side })
    .from(dormCleaningPhotos)
    .where(
      and(
        isNull(dormCleaningPhotos.photoKey),
        isNull(dormCleaningPhotos.fileRemovedAt),
      ),
    );
  const sides = new Map(without.map((photo) => [photo.id, photo.side]));
  await inSmallGroups([...sides.keys()], (id) =>
    addSampleCleaningPhoto(db, store, { id, side: sides.get(id) ?? "before" }),
  );
  return without.length;
}

/**
 * Adds the sample cleaning photos where there is a file storage, and
 * says in one line what was done. `store` is null while its settings are
 * empty: nothing is kept then, and the sample proofs stay without files.
 */
export async function sampleCleaningPhotosAdded(
  db: Database,
  store: FileStore | null,
): Promise<string> {
  if (!store) {
    return "The file storage settings are empty; no sample cleaning photo is kept.";
  }
  const added = await addSampleCleaningPhotos(db, store);
  return `Sample cleaning photos added: ${added}.`;
}
