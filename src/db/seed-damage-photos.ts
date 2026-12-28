import { and, eq, isNull } from "drizzle-orm";
import {
  DAMAGE_PHOTO_FILE_NAMES,
  DAMAGE_PHOTO_FOLDER,
} from "@/features/dorm/damage-words";
import { RETURN_PHOTO_RULE } from "@/features/dorm/return-photo";
import type { FileStore } from "@/files/file-store";
import { keepFile } from "@/files/keep-file";
import type { Database } from "./connect";
import { samplePhotoBytes } from "./sample-attendance-photo";
import { dormDamagePhotos } from "./schema";
import { inSmallGroups } from "./seed-return-photos";

async function addSampleDamagePhoto(
  db: Database,
  store: FileStore,
  id: string,
): Promise<void> {
  const kept = await keepFile(
    store,
    DAMAGE_PHOTO_FOLDER,
    { name: DAMAGE_PHOTO_FILE_NAMES.damage, bytes: samplePhotoBytes() },
    RETURN_PHOTO_RULE,
  );
  if (!kept.ok) {
    throw new Error(`The sample damage photo was refused: ${kept.fault}.`);
  }
  await db
    .update(dormDamagePhotos)
    .set({ photoKey: kept.key })
    .where(eq(dormDamagePhotos.id, id));
}

/**
 * Gives the drawn sample picture, which has no person in it, to every
 * photo of damage or repair without a file that was not removed as old
 * proof, where there is a file storage, and says in one line what was
 * done. For sample data only, so it is never run on the campus server.
 */
export async function sampleDamagePhotosAdded(
  db: Database,
  store: FileStore | null,
): Promise<string> {
  if (!store) {
    return "The file storage settings are empty; no sample damage photo is kept.";
  }
  const without = await db
    .select({ id: dormDamagePhotos.id })
    .from(dormDamagePhotos)
    .where(
      and(
        isNull(dormDamagePhotos.photoKey),
        isNull(dormDamagePhotos.fileRemovedAt),
      ),
    );
  await inSmallGroups(
    without.map((photo) => photo.id),
    (id) => addSampleDamagePhoto(db, store, id),
  );
  return `Sample damage photos added: ${without.length}.`;
}
