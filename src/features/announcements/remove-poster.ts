import { eq } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { announcementPosters } from "@/db/schema";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { NOT_ALLOWED, POSTER_GONE, POSTER_REMOVED } from "./poster-messages";
import { lockPosters } from "./poster-room";
import { dropPicture } from "./poster-store";

/**
 * Deletes a poster for good, then its picture from the file storage. It
 * waits for a change being saved, so the picture removed is the last one.
 */
export async function removePoster(
  db: Database,
  store: FileStore | null,
  actor: AccountForAccess,
  id: string,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_announcements")) return NOT_ALLOWED;
  if (!isUuid(id)) return POSTER_GONE;
  const removed = await db.transaction(async (tx) => {
    await lockPosters(tx);
    const [row] = await tx
      .delete(announcementPosters)
      .where(eq(announcementPosters.id, id))
      .returning({ pictureKey: announcementPosters.pictureKey });
    return row;
  });
  if (!removed) return POSTER_GONE;
  await dropPicture(store, removed.pictureKey);
  return { ok: true, value: POSTER_REMOVED };
}
