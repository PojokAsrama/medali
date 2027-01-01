import { and, eq, isNull, or, type SQL } from "drizzle-orm";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormCleaningDuties, dormCleaningPhotos, students } from "@/db/schema";
import type { FileStore } from "@/files/file-store";
import { CLEANING_PHOTO_FILE_NAMES } from "./cleaning-photo";
import { readResidentRoom } from "./cleaning-resident";
import { mayOnOwnFloor } from "./floor-switches";
import { type OpenedReturnPhoto, openKeptPhoto } from "./open-return-photo";
import { readStudentDorm } from "./student-dorm";

/**
 * The room whose proofs an account may open as a resident: the one its
 * student lives in on `today`, or null.
 */
async function ownRoomOf(
  db: Database,
  account: AccountForAccess,
  today: string,
): Promise<string | null> {
  const action = "send_dorm_cleaning_proof";
  if (!(await mayOnOwnFloor(db, account, action, today))) return null;
  if (account.studentId === null) return null;
  const dorm = await readStudentDorm(db, account.studentId, today);
  if (dorm === null) return null;
  const room = await readResidentRoom(db, account.studentId, dorm);
  return room?.id ?? null;
}

/** Which photos an account may open: of the students `visible` holds, or of its own room. */
function reachOf(visible: SQL | null, roomId: string | null): SQL | undefined {
  const ofRoom =
    roomId === null ? undefined : eq(dormCleaningDuties.roomId, roomId);
  return or(visible ?? undefined, ofRoom);
}

/** Where a photo is kept and which it is, when it is within reach and not removed. */
async function readPhoto(db: Database, id: string, reach: SQL | undefined) {
  const [photo] = await db
    .select({
      photoKey: dormCleaningPhotos.photoKey,
      side: dormCleaningPhotos.side,
    })
    .from(dormCleaningPhotos)
    .innerJoin(
      dormCleaningDuties,
      eq(dormCleaningDuties.id, dormCleaningPhotos.dutyId),
    )
    .innerJoin(students, eq(students.id, dormCleaningPhotos.sentBy))
    .where(
      and(
        eq(dormCleaningPhotos.id, id),
        isNull(dormCleaningPhotos.fileRemovedAt),
        reach,
      ),
    );
  return photo;
}

/**
 * A photo of a proof of cleaning, for the residents of the room the duty
 * is given to, whose room is the one they live in on `today`, and for
 * staff who may see the cleaning photos, among the students `visible`
 * holds as senders, which the caller reads from that right. `visible` is
 * null for an account without that right. A photo out of reach answers
 * as one that does not exist, so nobody learns which photos there are.
 * `account` is null for a visitor who is not signed in, and `id` comes
 * from the address and is not trusted.
 */
export async function openCleaningPhoto(
  db: Database,
  store: FileStore | null,
  account: AccountForAccess | null,
  visible: SQL | null,
  id: string,
  today: string,
): Promise<OpenedReturnPhoto> {
  if (account === null) return { ok: false, refusal: "not-signed-in" };
  const roomId = await ownRoomOf(db, account, today);
  if (visible === null && roomId === null) {
    return { ok: false, refusal: "not-allowed" };
  }
  // Where file keeping is off, no photo was kept.
  if (store === null || !isUuid(id)) return { ok: false, refusal: "not-found" };
  const photo = await readPhoto(db, id, reachOf(visible, roomId));
  if (!photo?.photoKey) return { ok: false, refusal: "not-found" };
  return openKeptPhoto(
    store,
    photo.photoKey,
    CLEANING_PHOTO_FILE_NAMES[photo.side],
  );
}
