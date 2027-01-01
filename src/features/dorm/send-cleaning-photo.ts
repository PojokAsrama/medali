import { and, eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormCleaningDuties,
  dormCleaningPhotos,
  dormCleaningPhotoTicks,
} from "@/db/schema";
import { fileFault, type SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { shownMoment } from "@/ui/day";
import { readDayOff } from "./cleaning-breaks";
import { CLEANING_PHOTO_SIDES, type CleaningPhotoSide } from "./cleaning-ids";
import {
  BEFORE_PHOTO_FIRST,
  dayOffRefusal,
  PROOF_DUTY_NOT_FOUND,
  PROOF_JUDGED,
  PROOF_KEY_USED,
  PROOF_NO_ROOM,
  PROOF_NOT_ALLOWED,
  proofSentWords,
  TICK_NOT_RESIDENT,
} from "./cleaning-messages";
import { CLEANING_PHOTO_FOLDER } from "./cleaning-photo";
import { readProofHours } from "./cleaning-proof-hours-store";
import { proofFault } from "./cleaning-proof-rules";
import {
  hasBeforePhoto,
  readRoomDuty,
  readRoomResidents,
} from "./cleaning-proof-store";
import { readResidentRoom } from "./cleaning-resident";
import { mayOnOwnFloor } from "./floor-switches";
import { dropReportPhoto, keepReportPhoto } from "./report-photo-store";
import { NO_RETURN_PHOTO_STORAGE } from "./return-messages";
import { RETURN_PHOTO_FAULTS, RETURN_PHOTO_RULE } from "./return-photo";
import { readStudentDorm } from "./student-dorm";

type Sender = Pick<Account, "roles" | "studentId">;

/** What "Kirim" on the camera of a proof of cleaning sends, not trusted. */
export interface SentCleaningPhoto {
  dutyId: string;
  /** The key the form made for the photo. */
  photoId: string;
  side: string;
  /** The residents ticked on a photo after; nothing for a photo before. */
  ticked: string[];
}

type NewPhoto = typeof dormCleaningPhotos.$inferInsert & {
  side: CleaningPhotoSide;
};

function isSide(side: string): side is CleaningPhotoSide {
  return (CLEANING_PHOTO_SIDES as readonly string[]).includes(side);
}

function sentAnswer(side: CleaningPhotoSide, sentAt: Date): Parsed<string> {
  return { ok: true, value: proofSentWords(side, shownMoment(sentAt)) };
}

/**
 * What a photo answers when its key is kept already, or null when it is
 * not: the same answer as the first time when it is the same photo, as a
 * second press of "Kirim" is the same photo.
 */
async function answerOfKept(
  db: Database,
  photoId: string,
  dutyId: string,
  side: CleaningPhotoSide,
): Promise<Parsed<string> | null> {
  const [kept] = await db
    .select({
      dutyId: dormCleaningPhotos.dutyId,
      side: dormCleaningPhotos.side,
      sentAt: dormCleaningPhotos.sentAt,
    })
    .from(dormCleaningPhotos)
    .where(eq(dormCleaningPhotos.id, photoId));
  if (!kept) return null;
  if (kept.dutyId !== dutyId || kept.side !== side) return PROOF_KEY_USED;
  return sentAnswer(side, kept.sentAt);
}

/** The ticked residents once each, when every one lives in the room; null when not. */
function tickedOf(
  sent: SentCleaningPhoto,
  side: CleaningPhotoSide,
  residents: string[],
): string[] | null {
  if (side === "before") return [];
  const ticked = [...new Set(sent.ticked)];
  for (const studentId of ticked) {
    if (!residents.includes(studentId)) return null;
  }
  return ticked;
}

/**
 * Adds a photo while its duty still waits to be judged, holding the duty
 * so two residents sending at once are saved one after the other. A
 * photo before replaces the whole earlier proof, a photo after only the
 * earlier photo after, which needs a photo before. Gives back the files of
 * what it replaced, or null when nothing was added.
 */
function addPhoto(
  db: Database,
  photo: NewPhoto,
  ticked: string[],
): Promise<string[] | null> {
  return db.transaction(async (tx) => {
    const [duty] = await tx
      .select({ status: dormCleaningDuties.status })
      .from(dormCleaningDuties)
      .where(eq(dormCleaningDuties.id, photo.dutyId))
      .for("update");
    if (duty?.status !== "scheduled") return null;
    const [same] = await tx
      .select({ id: dormCleaningPhotos.id })
      .from(dormCleaningPhotos)
      .where(eq(dormCleaningPhotos.id, photo.id));
    if (same) return null;
    const isAfter = photo.side === "after";
    if (isAfter && !(await hasBeforePhoto(tx, photo.dutyId))) return null;
    const replaced = await tx
      .delete(dormCleaningPhotos)
      .where(
        and(
          eq(dormCleaningPhotos.dutyId, photo.dutyId),
          isAfter ? eq(dormCleaningPhotos.side, "after") : undefined,
        ),
      )
      .returning({ photoKey: dormCleaningPhotos.photoKey });
    await tx.insert(dormCleaningPhotos).values(photo);
    if (ticked.length > 0) {
      await tx
        .insert(dormCleaningPhotoTicks)
        .values(ticked.map((studentId) => ({ photoId: photo.id, studentId })));
    }
    return replaced.flatMap((row) => (row.photoKey ? [row.photoKey] : []));
  });
}

/** What a photo answers that was not added, as things stand now. */
async function answerAfterLoss(
  db: Database,
  photo: NewPhoto,
  roomId: string,
  at: Date,
): Promise<Parsed<string>> {
  const kept = await answerOfKept(db, photo.id, photo.dutyId, photo.side);
  if (kept !== null) return kept;
  const duty = await readRoomDuty(db, photo.dutyId, roomId);
  if (!duty) return PROOF_DUTY_NOT_FOUND;
  const fault = proofFault(
    duty,
    at,
    await readProofHours(db, duty.dorm, duty.day),
  );
  if (fault !== null) return fault;
  if (photo.side === "after") return BEFORE_PHOTO_FIRST;
  return PROOF_JUDGED;
}

/**
 * "Kirim" on the camera of "Foto sebelum" or "Foto sesudah": keeps a
 * photo of a resident as proof of a cleaning duty of the room they live
 * in, on the duty's day, while it waits to be judged. Whose room it is
 * comes from the account: a duty of another room answers as one that
 * does not exist, and while cleaning is off it says so. The time of the photo is `at`, the moment on the
 * server's clock: what the phone says is not asked. A photo after needs
 * a photo before, and names the residents of the room who took part. A
 * photo sent again replaces the earlier one, whose file is removed.
 * `photoId` is the key the form made: a photo sent twice is kept once.
 * The photo goes to the file storage first and is saved after; when that
 * adds nothing the file is removed again. `store` is null where file
 * keeping is off: nothing is saved there, and the resident is told so.
 */
export async function sendCleaningPhoto(
  db: Database,
  store: FileStore | null,
  sender: Sender,
  sent: SentCleaningPhoto,
  photo: SentFile,
  at: Date,
): Promise<Parsed<string>> {
  const action = "send_dorm_cleaning_proof";
  if (!(await mayOnOwnFloor(db, sender, action, campusDay(at)))) {
    return PROOF_NOT_ALLOWED;
  }
  const { studentId } = sender;
  if (studentId === null) return PROOF_NOT_ALLOWED;
  const { side } = sent;
  if (!isUuid(sent.dutyId) || !isUuid(sent.photoId) || !isSide(side)) {
    return PROOF_DUTY_NOT_FOUND;
  }
  if (!sent.ticked.every(isUuid)) return TICK_NOT_RESIDENT;
  const wrongFile = fileFault(photo, RETURN_PHOTO_RULE);
  if (wrongFile !== null) {
    return { ok: false, error: RETURN_PHOTO_FAULTS[wrongFile] };
  }
  const dorm = await readStudentDorm(db, studentId, campusDay(at));
  if (dorm === null) return PROOF_NOT_ALLOWED;
  const room = await readResidentRoom(db, studentId, dorm);
  if (!room) return PROOF_NO_ROOM;
  const before = await answerOfKept(db, sent.photoId, sent.dutyId, side);
  if (before !== null) return before;
  const duty = await readRoomDuty(db, sent.dutyId, room.id);
  if (!duty) {
    const dayOff = await readDayOff(db, dorm, campusDay(at));
    return dayOff === null ? PROOF_DUTY_NOT_FOUND : dayOffRefusal(dayOff);
  }
  const fault = proofFault(
    duty,
    at,
    await readProofHours(db, duty.dorm, duty.day),
  );
  if (fault !== null) return fault;
  if (side === "after" && !(await hasBeforePhoto(db, duty.id))) {
    return BEFORE_PHOTO_FIRST;
  }
  const residents = await readRoomResidents(
    db,
    { id: room.id, dorm },
    campusDay(at),
  );
  const ticked = tickedOf(sent, side, residents);
  if (ticked === null) return TICK_NOT_RESIDENT;
  if (store === null) return NO_RETURN_PHOTO_STORAGE;

  const kept = await keepReportPhoto(store, CLEANING_PHOTO_FOLDER, photo);
  if (!kept.ok) return kept;
  const row: NewPhoto = {
    id: sent.photoId,
    dutyId: duty.id,
    side,
    sentBy: studentId,
    photoKey: kept.value,
    sentAt: at,
  };
  let replaced: string[] | null = null;
  try {
    replaced = await addPhoto(db, row, ticked);
  } finally {
    if (replaced === null) await dropReportPhoto(store, kept.value);
  }
  if (replaced === null) return answerAfterLoss(db, row, room.id, at);
  for (const photoKey of replaced) await dropReportPhoto(store, photoKey);
  return sentAnswer(side, at);
}
