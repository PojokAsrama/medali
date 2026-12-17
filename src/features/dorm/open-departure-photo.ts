import { and, eq, type SQL } from "drizzle-orm";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { dormDepartureReports, dormLeaves, students } from "@/db/schema";
import type { FileStore } from "@/files/file-store";
import {
  keptPhoto,
  type OpenedReturnPhoto,
  openReportPhoto,
} from "./open-return-photo";
import { DEPARTURE_PHOTO_FILE_NAME } from "./return-photo";

/** Where the photo of a report of leaving is kept, when its student is among `which`. */
async function photoKeyWithin(
  db: Database,
  which: SQL,
  reportId: string,
): Promise<string | "removed" | null> {
  const [report] = await db
    .select({
      photoKey: dormDepartureReports.photoKey,
      removedAt: dormLeaves.photosRemovedAt,
    })
    .from(dormDepartureReports)
    .innerJoin(dormLeaves, eq(dormLeaves.id, dormDepartureReports.leaveId))
    .innerJoin(students, eq(students.id, dormLeaves.studentId))
    .where(and(eq(dormDepartureReports.id, reportId), which));
  return keptPhoto(report);
}

/**
 * The photo of a report of leaving the dorm, for the resident who sent
 * it and for staff who may see that leave, as `openReportPhoto` says.
 */
export function openDeparturePhoto(
  db: Database,
  store: FileStore | null,
  account: AccountForAccess | null,
  visible: SQL | null,
  id: string,
): Promise<OpenedReturnPhoto> {
  return openReportPhoto(
    store,
    account,
    visible,
    id,
    (which, reportId) => photoKeyWithin(db, which, reportId),
    DEPARTURE_PHOTO_FILE_NAME,
  );
}
