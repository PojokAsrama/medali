import { and, asc, eq, inArray, isNull, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  dormCleaningDuties,
  dormCleaningPhotos,
  dormCleaningPhotoTicks,
  dormCleaningPlaces,
  dormRoomPlaces,
  students,
} from "@/db/schema";
import { readDormCohorts } from "@/dorms/dorm-cohorts";
import type { DormId } from "@/dorms/dorms";
import { takesRoomIn } from "@/dorms/resident-condition";
import type { FileStore } from "@/files/file-store";
import { type DutyProof, NO_PROOF } from "./cleaning-photo";
import type { ProofDuty } from "./cleaning-proof-rules";
import { DUTY_SHOWN, PLACE_OF_DUTY } from "./cleaning-schedule";
import { dropReportPhoto } from "./report-photo-store";

/*
 * What sending proof of a cleaning duty and the screens that show it share.
 */

/** A duty of a room that shows, as sending proof of it needs it. */
export async function readRoomDuty(
  db: Database,
  dutyId: string,
  roomId: string,
): Promise<(ProofDuty & { id: string }) | undefined> {
  const [duty] = await db
    .select({
      id: dormCleaningDuties.id,
      day: dormCleaningDuties.day,
      status: dormCleaningDuties.status,
    })
    .from(dormCleaningDuties)
    .leftJoin(dormCleaningPlaces, PLACE_OF_DUTY)
    .where(
      and(
        eq(dormCleaningDuties.id, dutyId),
        eq(dormCleaningDuties.roomId, roomId),
        DUTY_SHOWN,
      ),
    );
  return duty;
}

/** Whether a duty has its photo before. */
export async function hasBeforePhoto(
  db: Database,
  dutyId: string,
): Promise<boolean> {
  const [before] = await db
    .select({ id: dormCleaningPhotos.id })
    .from(dormCleaningPhotos)
    .where(
      and(
        eq(dormCleaningPhotos.dutyId, dutyId),
        eq(dormCleaningPhotos.side, "before"),
      ),
    );
  return before !== undefined;
}

/** A resident of a room, as the ticks of a selfie after name them. */
export interface RoomResident {
  id: string;
  name: string;
}

/** A room of a dorm, as its residents are read. */
export interface DormRoom {
  id: string;
  dorm: DormId;
}

/**
 * The residents of a room on `day`, by name: those with a place in it
 * who live in its dorm then, as Ploting kamar counts them. A place left
 * behind by someone who no longer lives there does not count.
 */
export async function readRoomResidentNames(
  db: Database,
  room: DormRoom,
  day: string,
): Promise<RoomResident[]> {
  const dormCohorts = (await readDormCohorts(db, day)) ?? [];
  return db
    .select({ id: students.id, name: students.name })
    .from(dormRoomPlaces)
    .innerJoin(students, eq(students.id, dormRoomPlaces.studentId))
    .where(
      and(
        eq(dormRoomPlaces.roomId, room.id),
        isNull(students.deletedAt),
        takesRoomIn(room.dorm, dormCohorts),
      ),
    )
    .orderBy(asc(students.name));
}

/** The ids of the residents of a room on `day`, as `readRoomResidentNames` reads them. */
export async function readRoomResidents(
  db: Database,
  room: DormRoom,
  day: string,
): Promise<string[]> {
  const residents = await readRoomResidentNames(db, room, day);
  return residents.map((resident) => resident.id);
}

async function readTicks(
  db: Database,
  photoIds: string[],
  visible: SQL | undefined,
): Promise<Map<string, string[]>> {
  const ticks = new Map<string, string[]>();
  if (photoIds.length === 0) return ticks;
  const rows = await db
    .select({ photoId: dormCleaningPhotoTicks.photoId, name: students.name })
    .from(dormCleaningPhotoTicks)
    .innerJoin(students, eq(students.id, dormCleaningPhotoTicks.studentId))
    .where(and(inArray(dormCleaningPhotoTicks.photoId, photoIds), visible))
    .orderBy(asc(students.name));
  for (const row of rows) {
    ticks.set(row.photoId, [...(ticks.get(row.photoId) ?? []), row.name]);
  }
  return ticks;
}

/**
 * The proof of each of these duties that has a photo, by the id of its
 * duty. Two reads. With `visible`, only the photos of the senders it
 * holds, and only the ticked students it holds, are read.
 */
export async function readProofs(
  db: Database,
  dutyIds: string[],
  visible?: SQL,
): Promise<Map<string, DutyProof>> {
  const proofs = new Map<string, DutyProof>();
  if (dutyIds.length === 0) return proofs;
  const photos = await db
    .select({
      id: dormCleaningPhotos.id,
      dutyId: dormCleaningPhotos.dutyId,
      side: dormCleaningPhotos.side,
      sentAt: dormCleaningPhotos.sentAt,
      senderName: students.name,
      photoKey: dormCleaningPhotos.photoKey,
      fileRemovedAt: dormCleaningPhotos.fileRemovedAt,
    })
    .from(dormCleaningPhotos)
    .innerJoin(students, eq(students.id, dormCleaningPhotos.sentBy))
    .where(and(inArray(dormCleaningPhotos.dutyId, dutyIds), visible));
  const ticks = await readTicks(
    db,
    photos.map((photo) => photo.id),
    visible,
  );
  for (const { dutyId, side, photoKey, ...photo } of photos) {
    const proof = proofs.get(dutyId) ?? { ...NO_PROOF };
    proof[side] = {
      ...photo,
      hasPhoto: photoKey !== null && photo.fileRemovedAt === null,
      ticked: ticks.get(photo.id) ?? [],
    };
    proofs.set(dutyId, proof);
  }
  return proofs;
}

/** Where the photos of the duties `which` holds are kept, read before they are removed. */
export async function readPhotoKeysOf(
  db: Database,
  which: SQL | undefined,
): Promise<string[]> {
  const rows = await db
    .select({ photoKey: dormCleaningPhotos.photoKey })
    .from(dormCleaningPhotos)
    .innerJoin(
      dormCleaningDuties,
      eq(dormCleaningDuties.id, dormCleaningPhotos.dutyId),
    )
    .where(which);
  return rows.flatMap((row) => (row.photoKey ? [row.photoKey] : []));
}

/**
 * Removes from the file storage the photos of duties that were removed.
 * A storage that fails is logged, as a replaced photo is: no one can
 * reach the file any more.
 */
export async function dropPhotoFiles(
  store: FileStore | null,
  photoKeys: string[],
): Promise<void> {
  if (store === null) return;
  for (const photoKey of photoKeys) await dropReportPhoto(store, photoKey);
}
