import { and, eq, isNull } from "drizzle-orm";
import {
  DEPARTURE_PHOTO_FILE_NAME,
  DEPARTURE_PHOTO_FOLDER,
  RETURN_PHOTO_RULE,
} from "@/features/dorm/return-photo";
import type { FileStore } from "@/files/file-store";
import { keepFile } from "@/files/keep-file";
import type { Database } from "./connect";
import { samplePhotoBytes } from "./sample-attendance-photo";
import { dormDepartureReports, dormLeaves } from "./schema";
import { inSmallGroups } from "./seed-return-photos";

async function addSampleDeparturePhoto(
  db: Database,
  store: FileStore,
  reportId: string,
  photo: { name: string; bytes: Uint8Array },
): Promise<void> {
  const kept = await keepFile(
    store,
    DEPARTURE_PHOTO_FOLDER,
    photo,
    RETURN_PHOTO_RULE,
  );
  if (!kept.ok) {
    throw new Error(`The sample departure photo was refused: ${kept.fault}.`);
  }
  await db
    .update(dormDepartureReports)
    .set({ photoKey: kept.key })
    .where(eq(dormDepartureReports.id, reportId));
}

/**
 * Gives the drawn sample picture, which has no person in it, to every
 * report of leaving the dorm without a photo, and says how many got one.
 * That is the sample reports alone: the photo a resident sends is kept
 * before their report is saved. The reports of leave whose photos were removed
 * get none again. Each gets a copy of its own. Run a
 * second time it finds none left. It is for sample data only, so it is
 * never run on the campus server.
 */
export async function addSampleDeparturePhotos(
  db: Database,
  store: FileStore,
): Promise<number> {
  const without = await db
    .select({ id: dormDepartureReports.id })
    .from(dormDepartureReports)
    .innerJoin(dormLeaves, eq(dormLeaves.id, dormDepartureReports.leaveId))
    .where(
      and(
        isNull(dormDepartureReports.photoKey),
        isNull(dormLeaves.photosRemovedAt),
      ),
    );
  const photo = { name: DEPARTURE_PHOTO_FILE_NAME, bytes: samplePhotoBytes() };
  await inSmallGroups(
    without.map(({ id }) => id),
    (id) => addSampleDeparturePhoto(db, store, id, photo),
  );
  return without.length;
}

/**
 * Adds the sample departure photos where there is a file storage, and
 * says in one line what was done. `store` is null while its settings are
 * empty: nothing is kept then, and the sample reports stay without
 * photos.
 */
export async function sampleDeparturePhotosAdded(
  db: Database,
  store: FileStore | null,
): Promise<string> {
  if (!store) {
    return "The file storage settings are empty; no sample departure photo is kept.";
  }
  const added = await addSampleDeparturePhotos(db, store);
  return `Sample departure photos added: ${added}.`;
}
