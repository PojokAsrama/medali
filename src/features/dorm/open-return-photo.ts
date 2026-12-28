import { and, eq, isNull, or, type SQL } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormLeaves, dormReturnReports, students } from "@/db/schema";
import type { Download, Refusal } from "@/files/download-response";
import { JPEG } from "@/files/file-kinds";
import type { FileStore } from "@/files/file-store";
import { RETURN_PHOTO_FILE_NAME } from "./return-photo";

export type OpenedReturnPhoto =
  | { ok: true; file: Download }
  | { ok: false; refusal: Refusal };

function refused(refusal: Refusal): OpenedReturnPhoto {
  return { ok: false, refusal };
}

/** The account's own report photos, when it reports on its own leave. */
function ownOf(account: AccountForAccess): SQL | null {
  if (!may(account.roles, "report_dorm_return")) return null;
  if (account.studentId === null) return null;
  return eq(students.id, account.studentId);
}

/** Which report photos an account may open: those `visible` holds, and its own. */
function whichOf(account: AccountForAccess, visible: SQL | null): SQL | null {
  const own = ownOf(account);
  if (visible === null) return own;
  if (own === null) return visible;
  return or(visible, own) ?? null;
}

/** Where the photo of a report is kept, when its student is among `which`. */
async function photoKeyWithin(
  db: Database,
  which: SQL,
  reportId: string,
): Promise<string | "removed" | null> {
  const [report] = await db
    .select({
      photoKey: dormReturnReports.photoKey,
      removedAt: dormLeaves.photosRemovedAt,
    })
    .from(dormReturnReports)
    .innerJoin(dormLeaves, eq(dormLeaves.id, dormReturnReports.leaveId))
    .innerJoin(students, eq(students.id, dormLeaves.studentId))
    .where(
      and(
        eq(dormReturnReports.id, reportId),
        isNull(dormReturnReports.fileRemovedAt),
        which,
      ),
    );
  return keptPhoto(report);
}

/**
 * A storage that fails or cannot be reached is not an error to pass on:
 * the person is told to try again, and the cause is logged, which names
 * no person and no key.
 */
async function keptBytes(
  store: FileStore,
  photoKey: string,
): Promise<Uint8Array | "unreachable" | null> {
  try {
    return await store.get(photoKey);
  } catch (error) {
    console.error("A kept report photo was not opened.", error);
    return "unreachable";
  }
}

/** Where the photo of a report is kept, when its student is among `which`; null when not. */
export type PhotoKeyReader = (
  which: SQL,
  reportId: string,
) => Promise<string | "removed" | null>;

/**
 * Where the photo of a report read with the photos of its leave is kept,
 * "removed" once those were removed, or null for no report or no photo.
 */
export function keptPhoto(
  report: { photoKey: string | null; removedAt: Date | null } | undefined,
): string | "removed" | null {
  if (report === undefined) return null;
  if (report.removedAt !== null) return "removed";
  return report.photoKey;
}

/**
 * The photo of a report of leaving or of a return, for the accounts that
 * may open it: the resident who sent it, and staff who may see that
 * leave, among the leave `visible` holds, which the caller reads from
 * `leavePhotoReach`: for Ketua Program Studi those of their own program
 * only, for BAM - KI those with a report of a return. `visible` is null
 * for an account without such a right. The photo of a report out of reach answers as one that does not
 * exist, so nobody learns which reports there are. `account` is null for
 * a visitor who is not signed in, and `id` comes from the address and is
 * not trusted. `readKey` finds the photo of the report, and `name` is
 * the name it is given.
 */
export async function openReportPhoto(
  store: FileStore | null,
  account: AccountForAccess | null,
  visible: SQL | null,
  id: string,
  readKey: PhotoKeyReader,
  name: string,
): Promise<OpenedReturnPhoto> {
  if (account === null) return refused("not-signed-in");
  const which = whichOf(account, visible);
  if (which === null) return refused("not-allowed");
  // Where file keeping is off, no photo was kept.
  if (store === null || !isUuid(id)) return refused("not-found");

  const photoKey = await readKey(which, id);
  if (photoKey === null) return refused("not-found");
  if (photoKey === "removed") return refused("removed");
  return openKeptPhoto(store, photoKey, name);
}

/** A kept photo from the file storage, under `name`, once who asks was checked. */
export async function openKeptPhoto(
  store: FileStore,
  photoKey: string,
  name: string,
): Promise<OpenedReturnPhoto> {
  const bytes = await keptBytes(store, photoKey);
  if (bytes === "unreachable") return refused("unreachable");
  if (bytes === null) return refused("not-found");
  return {
    ok: true,
    file: { name, contentType: JPEG.contentType, bytes },
  };
}

/** The photo of a report of a return, for the accounts that may open it, as `openReportPhoto` says. */
export function openReturnPhoto(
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
    RETURN_PHOTO_FILE_NAME,
  );
}
