import { asc, eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  dormCleaningDuties,
  dormCleaningPhotos,
  dormCleaningPhotoTicks,
} from "@/db/schema";
import { addTestRoom, placeTestResident } from "@/dorms/test-records";
import { CLEANING_PHOTO_FILE_NAMES } from "./cleaning-photo";
import { addTestResidents, type TestResident } from "./test-leave";
import { addTestActor, type TestActor } from "./test-records";

/** Made-up rooms, duties and photos for the checks of the proofs of cleaning. */

/** A made-up photo: bytes that start as a JPEG does. It is a picture of nobody. */
export function testCleaningPhoto(side: "before" | "after" = "before") {
  return {
    name: CLEANING_PHOTO_FILE_NAMES[side],
    bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]),
  };
}

export interface ProofSetting {
  /** Two residents of the room with the duty. */
  ani: TestResident;
  bea: TestResident;
  /** A resident of another room. */
  cici: TestResident;
  manager: TestActor;
  roomId: string;
  dutyId: string;
}

/**
 * The odd period of `year`, three Reguler women of that angkatan who live
 * in Cipta Bakti, two in one room and one in another, and an own-room
 * duty of the first room on `day`. `nims` and `rooms` are the file's own.
 */
export async function addProofSetting(
  db: Database,
  year: number,
  day: string,
  nims: [string, string, string],
  rooms: [string, string],
): Promise<ProofSetting> {
  const [ani, bea, cici] = await addTestResidents(
    db,
    year,
    `Prodi Uji Bukti ${year}`,
    nims,
  );
  if (!ani || !bea || !cici) throw new Error("The residents were not added.");
  const roomId = await addTestRoom(db, { number: rooms[0] });
  const otherRoom = await addTestRoom(db, { number: rooms[1] });
  await placeTestResident(db, roomId, ani.studentId);
  await placeTestResident(db, roomId, bea.studentId);
  await placeTestResident(db, otherRoom, cici.studentId);
  const manager = await addTestActor(db, `Pengelola Uji Bukti ${year}`, [
    "dorm_manager",
  ]);
  const [duty] = await db
    .insert(dormCleaningDuties)
    .values({
      day,
      dorm: "cipta_bakti",
      roomId,
      roomNumber: rooms[0],
      createdBy: manager.id,
    })
    .returning({ id: dormCleaningDuties.id });
  if (!duty) throw new Error("The duty was not added.");
  return { ani, bea, cici, manager, roomId, dutyId: duty.id };
}

/** The photos of a duty as kept, before first. */
export function photosOfDuty(db: Database, dutyId: string) {
  return db
    .select()
    .from(dormCleaningPhotos)
    .where(eq(dormCleaningPhotos.dutyId, dutyId))
    .orderBy(asc(dormCleaningPhotos.side));
}

/** The students ticked on a photo. */
export async function ticksOf(db: Database, photoId: string) {
  const ticks = await db
    .select({ studentId: dormCleaningPhotoTicks.studentId })
    .from(dormCleaningPhotoTicks)
    .where(eq(dormCleaningPhotoTicks.photoId, photoId));
  return ticks.map((tick) => tick.studentId).sort();
}
