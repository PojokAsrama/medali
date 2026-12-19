import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import type { Download, Refusal } from "@/files/download-response";
import { JPEG } from "@/files/file-kinds";
import type { FileStore } from "@/files/file-store";
import { PICTURE_FILE_NAME } from "./poster-picture";
import { pictureKeyFor } from "./read-posters";

export type OpenedPicture =
  | { ok: true; file: Download }
  | { ok: false; refusal: Refusal };

function refused(refusal: Refusal): OpenedPicture {
  return { ok: false, refusal };
}

async function keptBytes(
  store: FileStore,
  key: string,
): Promise<Uint8Array | "unreachable" | null> {
  try {
    return await store.get(key);
  } catch (error) {
    console.error("The picture of a poster was not opened.", error);
    return "unreachable";
  }
}

/**
 * The picture of a poster: of any poster for those who manage them, and
 * of one that runs today and is for them for a student. Any other
 * poster answers a student as one that does not exist. `account` is null for a
 * visitor who is not signed in, and `posterId` comes from the address and
 * is not trusted.
 */
export async function openPosterPicture(
  db: Database,
  store: FileStore | null,
  account: AccountForAccess | null,
  posterId: string,
  today: string,
): Promise<OpenedPicture> {
  if (account === null) return refused("not-signed-in");
  const mayOpen =
    may(account.roles, "manage_announcements") ||
    may(account.roles, "view_running_announcements");
  if (!mayOpen) return refused("not-allowed");
  if (store === null || !isUuid(posterId)) return refused("not-found");

  const key = await pictureKeyFor(db, account, posterId, today);
  if (key === null) return refused("not-found");
  const bytes = await keptBytes(store, key);
  if (bytes === "unreachable") return refused("unreachable");
  if (bytes === null) return refused("not-found");
  return {
    ok: true,
    file: { name: PICTURE_FILE_NAME, contentType: JPEG.contentType, bytes },
  };
}
