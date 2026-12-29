import { and, eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormDamagePhotos, dormDamageReports } from "@/db/schema";
import { fileFault, type SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import {
  DAMAGE_CLOSED,
  DAMAGE_NOT_ALLOWED,
  DAMAGE_NOT_FOUND,
  DAMAGE_PHOTO_FOLDER,
  DAMAGE_REPAIRED,
  NO_DAMAGE_PHOTO_STORAGE,
} from "./damage-words";
import { dropReportPhoto, keepReportPhoto } from "./report-photo-store";
import { RETURN_PHOTO_FAULTS, RETURN_PHOTO_RULE } from "./return-photo";
import { readStudentDorm } from "./student-dorm";

const DONE = { ok: true, value: DAMAGE_REPAIRED } as const;

type Repair = Required<
  Pick<
    typeof dormDamagePhotos.$inferInsert,
    "id" | "reportId" | "sentBy" | "photoKey" | "sentAt"
  >
>;

/** Whether this very photo already closed the report. */
async function isKept(db: Database, photoId: string, reportId: string) {
  const [kept] = await db
    .select({ id: dormDamagePhotos.id })
    .from(dormDamagePhotos)
    .where(
      and(
        eq(dormDamagePhotos.id, photoId),
        eq(dormDamagePhotos.reportId, reportId),
      ),
    );
  return kept !== undefined;
}

/**
 * Closes a report with its repair photo while it is still open: of two
 * at once, or of a repair and a cancel, only the first counts.
 */
function closeReport(db: Database, repair: Repair): Promise<boolean> {
  return db.transaction(async (tx) => {
    const closed = await tx
      .update(dormDamageReports)
      .set({ status: "repaired" })
      .where(
        and(
          eq(dormDamageReports.id, repair.reportId),
          eq(dormDamageReports.status, "open"),
        ),
      )
      .returning({ id: dormDamageReports.id });
    if (closed.length === 0) return false;
    await tx.insert(dormDamagePhotos).values({ ...repair, side: "repair" });
    return true;
  });
}

/**
 * The repair photo of a damage, from asset staff of the dorm it is in. A
 * report of another dorm answers as one that does not exist. `photoId`
 * is the key the camera made: a photo sent twice is kept once.
 */
export async function sendDamageRepair(
  db: Database,
  store: FileStore | null,
  actor: Pick<Account, "roles" | "studentId">,
  reportId: string,
  photoId: string,
  photo: SentFile,
  at: Date,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "repair_dorm_damage")) return DAMAGE_NOT_ALLOWED;
  const { studentId } = actor;
  if (studentId === null) return DAMAGE_NOT_ALLOWED;
  if (!isUuid(reportId) || !isUuid(photoId)) return DAMAGE_NOT_FOUND;
  const fault = fileFault(photo, RETURN_PHOTO_RULE);
  if (fault !== null) return { ok: false, error: RETURN_PHOTO_FAULTS[fault] };
  const dorm = await readStudentDorm(db, studentId, campusDay(at));
  if (dorm === null) return DAMAGE_NOT_FOUND;
  const [report] = await db
    .select({ status: dormDamageReports.status })
    .from(dormDamageReports)
    .where(
      and(eq(dormDamageReports.id, reportId), eq(dormDamageReports.dorm, dorm)),
    );
  if (!report) return DAMAGE_NOT_FOUND;
  if (await isKept(db, photoId, reportId)) return DONE;
  if (report.status !== "open") return DAMAGE_CLOSED;
  if (store === null) return NO_DAMAGE_PHOTO_STORAGE;

  const kept = await keepReportPhoto(store, DAMAGE_PHOTO_FOLDER, photo);
  if (!kept.ok) return kept;
  let closed = false;
  try {
    closed = await closeReport(db, {
      id: photoId,
      reportId,
      sentBy: studentId,
      photoKey: kept.value,
      sentAt: at,
    });
  } finally {
    if (!closed) await dropReportPhoto(store, kept.value);
  }
  if (closed) return DONE;
  return (await isKept(db, photoId, reportId)) ? DONE : DAMAGE_CLOSED;
}
