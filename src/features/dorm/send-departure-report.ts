import { eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormDepartureReports } from "@/db/schema";
import { fileFault, type SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { shownMoment } from "@/ui/day";
import {
  DEPARTURE_ALREADY_SENT,
  DEPARTURE_KEY_USED,
  DEPARTURE_NOT_A_RESIDENT,
  DEPARTURE_NOT_ALLOWED,
  departureSentWords,
} from "./departure-messages";
import { departureFault } from "./departure-rules";
import { readDeparture } from "./departure-store";
import { LEAVE_NOT_FOUND } from "./leave-messages";
import { dropReportPhoto, keepReportPhoto } from "./report-photo-store";
import { NO_RETURN_PHOTO_STORAGE } from "./return-messages";
import {
  DEPARTURE_PHOTO_FOLDER,
  RETURN_PHOTO_FAULTS,
  RETURN_PHOTO_RULE,
} from "./return-photo";
import { lockLeave, readOwnLeave, type StoredLeave } from "./return-store";
import { readStudentDorm } from "./student-dorm";

function sentAnswer(sentAt: Date): Parsed<string> {
  return { ok: true, value: departureSentWords(shownMoment(sentAt)) };
}

/**
 * What a report answers when its key is kept already, or null when it
 * is not: the same answer as the first time when it is this leave's, as
 * a second press of "Kirim laporan keluar" is the same report.
 */
async function answerOfKept(
  db: Database,
  reportId: string,
  leave: StoredLeave,
): Promise<Parsed<string> | null> {
  const [kept] = await db
    .select({
      leaveId: dormDepartureReports.leaveId,
      sentAt: dormDepartureReports.sentAt,
    })
    .from(dormDepartureReports)
    .where(eq(dormDepartureReports.id, reportId));
  if (!kept) return null;
  if (kept.leaveId !== leave.id) return DEPARTURE_KEY_USED;
  return sentAnswer(kept.sentAt);
}

type NewDeparture = typeof dormDepartureReports.$inferInsert;

/**
 * Adds a report of leaving while its leave is still approved. It holds
 * the leave first, so a return recorded at the same moment is saved
 * before or after it, never beside it. The database keeps one per leave
 * and one per key: a second at once adds nothing. Says whether it was
 * added.
 */
function addDeparture(db: Database, report: NewDeparture): Promise<boolean> {
  return db.transaction(async (tx) => {
    const leave = await lockLeave(tx, report.leaveId);
    if (leave?.status !== "approved") return false;
    const added = await tx
      .insert(dormDepartureReports)
      .values(report)
      .onConflictDoNothing()
      .returning({ id: dormDepartureReports.id });
    return added.length > 0;
  });
}

/** What a report answers that was not added, as things stand now. */
async function answerAfterLoss(
  db: Database,
  reportId: string,
  leave: StoredLeave,
  at: Date,
): Promise<Parsed<string>> {
  const kept = await answerOfKept(db, reportId, leave);
  if (kept !== null) return kept;
  const now = await readOwnLeave(db, leave.studentId, leave.id);
  if (now === undefined) return LEAVE_NOT_FOUND;
  return departureFault(now, at) ?? DEPARTURE_ALREADY_SENT;
}

/**
 * "Kirim laporan keluar": keeps the photo of the resident's report that
 * they leave the dorm on approved Izin pesiar or Izin khusus. It needs
 * no check. Whose leave it is comes from the account: the leave of
 * another answers as one that does not exist. The time of the report is
 * `at`, the moment on the server's clock: what the phone says is not
 * asked. It opens some minutes before the start and closes at the
 * return time, and a leave has one. `reportId` is the key the form
 * made: a report sent twice is kept once, and both answer the same. The
 * photo goes to the file storage first and the report is saved after;
 * when that adds nothing the photo is removed again. `store` is null
 * where file keeping is off: nothing is saved there, and the resident is
 * told so.
 */
export async function sendDepartureReport(
  db: Database,
  store: FileStore | null,
  actor: Pick<Account, "roles" | "studentId">,
  leaveId: string,
  reportId: string,
  photo: SentFile,
  at: Date,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "report_dorm_return")) return DEPARTURE_NOT_ALLOWED;
  const { studentId } = actor;
  if (studentId === null) return DEPARTURE_NOT_ALLOWED;
  if (!isUuid(leaveId) || !isUuid(reportId)) return LEAVE_NOT_FOUND;
  const fault = fileFault(photo, RETURN_PHOTO_RULE);
  if (fault !== null) return { ok: false, error: RETURN_PHOTO_FAULTS[fault] };
  const dorm = await readStudentDorm(db, studentId, campusDay(at));
  if (dorm === null) return DEPARTURE_NOT_A_RESIDENT;
  const leave = await readOwnLeave(db, studentId, leaveId);
  if (!leave) return LEAVE_NOT_FOUND;
  const before = await answerOfKept(db, reportId, leave);
  if (before !== null) return before;
  const wrong = departureFault(leave, at);
  if (wrong !== null) return wrong;
  if (await readDeparture(db, leave.id)) return DEPARTURE_ALREADY_SENT;
  if (store === null) return NO_RETURN_PHOTO_STORAGE;

  const kept = await keepReportPhoto(store, DEPARTURE_PHOTO_FOLDER, photo);
  if (!kept.ok) return kept;
  let added = false;
  try {
    added = await addDeparture(db, {
      id: reportId,
      leaveId: leave.id,
      photoKey: kept.value,
      sentAt: at,
    });
  } finally {
    if (!added) await dropReportPhoto(store, kept.value);
  }
  if (added) return sentAnswer(at);
  return answerAfterLoss(db, reportId, leave, at);
}
