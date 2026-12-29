import { and, eq, isNull, ne } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormDamagePhotos, dormDamageReports } from "@/db/schema";
import type { FileStore } from "@/files/file-store";
import { damageReach } from "./damage-reach";
import { DAMAGE_PHOTO_FILE_NAMES } from "./damage-words";
import { type OpenedReturnPhoto, openKeptPhoto } from "./open-return-photo";

/**
 * The photo of a damage or of its repair, for an account that may see its
 * report. A cancelled report and a report out of reach answer as ones
 * that do not exist. `id` comes from the address and is not trusted.
 */
export async function openDamagePhoto(
  db: Database,
  store: FileStore | null,
  account: AccountForAccess | null,
  id: string,
): Promise<OpenedReturnPhoto> {
  if (account === null) return { ok: false, refusal: "not-signed-in" };
  const reach = await damageReach(db, account, campusDay());
  if (reach === null) return { ok: false, refusal: "not-allowed" };
  if (store === null || !isUuid(id)) {
    return { ok: false, refusal: "not-found" };
  }
  const [photo] = await db
    .select({
      photoKey: dormDamagePhotos.photoKey,
      side: dormDamagePhotos.side,
    })
    .from(dormDamagePhotos)
    .innerJoin(
      dormDamageReports,
      eq(dormDamageReports.id, dormDamagePhotos.reportId),
    )
    .where(
      and(
        eq(dormDamagePhotos.id, id),
        isNull(dormDamagePhotos.fileRemovedAt),
        ne(dormDamageReports.status, "cancelled"),
        reach,
      ),
    );
  if (!photo?.photoKey) return { ok: false, refusal: "not-found" };
  return openKeptPhoto(
    store,
    photo.photoKey,
    DAMAGE_PHOTO_FILE_NAMES[photo.side],
  );
}
