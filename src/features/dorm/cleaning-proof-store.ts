import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  dormCleaningDuties,
  dormCleaningPhotos,
  dormCleaningPhotoTicks,
  dormCleaningPlaces,
  dormRoomPlaces,
  students,
} from "@/db/schema";
import type { CleaningPhotoSide } from "./cleaning-ids";
import type { ProofDuty } from "./cleaning-proof-rules";
import { DUTY_SHOWN, PLACE_OF_DUTY } from "./cleaning-schedule";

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

/** The students with a place in a room, by name. */
export async function readRoomResidentNames(
  db: Database,
  roomId: string,
): Promise<RoomResident[]> {
  return db
    .select({ id: students.id, name: students.name })
    .from(dormRoomPlaces)
    .innerJoin(students, eq(students.id, dormRoomPlaces.studentId))
    .where(and(eq(dormRoomPlaces.roomId, roomId), isNull(students.deletedAt)))
    .orderBy(asc(students.name));
}

/** The ids of the students with a place in a room. */
export async function readRoomResidents(
  db: Database,
  roomId: string,
): Promise<string[]> {
  const residents = await readRoomResidentNames(db, roomId);
  return residents.map((resident) => resident.id);
}

/** One photo of a proof as the screens show it. */
export interface ProofPhoto {
  id: string;
  /** When the server received it. */
  sentAt: Date;
  senderName: string;
  /** Whether its file is still kept and may be served. */
  hasPhoto: boolean;
  fileRemovedAt: Date | null;
  /** The names of the residents ticked; none for a photo before. */
  ticked: string[];
}

/** The proof of one duty: its photo before and its selfie after, each null until sent. */
export type DutyProof = Record<CleaningPhotoSide, ProofPhoto | null>;

export const NO_PROOF: DutyProof = { before: null, after: null };

async function readTicks(
  db: Database,
  photoIds: string[],
): Promise<Map<string, string[]>> {
  const ticks = new Map<string, string[]>();
  if (photoIds.length === 0) return ticks;
  const rows = await db
    .select({ photoId: dormCleaningPhotoTicks.photoId, name: students.name })
    .from(dormCleaningPhotoTicks)
    .innerJoin(students, eq(students.id, dormCleaningPhotoTicks.studentId))
    .where(inArray(dormCleaningPhotoTicks.photoId, photoIds))
    .orderBy(asc(students.name));
  for (const row of rows) {
    ticks.set(row.photoId, [...(ticks.get(row.photoId) ?? []), row.name]);
  }
  return ticks;
}

/** The proof of each of these duties that has a photo, by the id of its duty. Two reads. */
export async function readProofs(
  db: Database,
  dutyIds: string[],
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
    .where(inArray(dormCleaningPhotos.dutyId, dutyIds));
  const ticks = await readTicks(
    db,
    photos.map((photo) => photo.id),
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
