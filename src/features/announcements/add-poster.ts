import { eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { announcementPosters } from "@/db/schema";
import { fileFault, type SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { type PosterFields, parseNewPoster } from "./poster-input";
import {
  NO_STORAGE,
  NOT_ALLOWED,
  PICTURE_NOT_KEPT,
  POSTER_ADDED,
  POSTER_GONE,
} from "./poster-messages";
import { NO_PICTURE, PICTURE_FAULTS, PICTURE_RULE } from "./poster-picture";
import { fullDayRefusal, lockPosters } from "./poster-room";
import { dropPicture, keepPicture } from "./poster-store";

const ADDED = { ok: true, value: POSTER_ADDED } as const;

async function isKept(db: Database, id: string): Promise<boolean> {
  const [kept] = await db
    .select({ id: announcementPosters.id })
    .from(announcementPosters)
    .where(eq(announcementPosters.id, id));
  return kept !== undefined;
}

/** Adds the poster, or gives why not. A key that is kept already adds nothing. */
function insertPoster(
  db: Database,
  poster: typeof announcementPosters.$inferInsert & { id: string },
): Promise<{ added: boolean; answer: Parsed<string> }> {
  return db.transaction(async (tx) => {
    await lockPosters(tx);
    if (await isKept(tx, poster.id)) return { added: false, answer: ADDED };
    const full = await fullDayRefusal(tx, poster, null);
    if (full !== null) return { added: false, answer: full };
    await tx.insert(announcementPosters).values(poster);
    return { added: true, answer: ADDED };
  });
}

/**
 * Adds a poster to Pengumuman. `id` is the key the form made: a form sent
 * twice is kept once, and both answer the same. The picture goes to the
 * file storage first and the poster is saved after; when that adds
 * nothing the picture is removed again. `store` is null where file
 * keeping is off, and `at` is the moment on the server's clock.
 */
export async function addPoster(
  db: Database,
  store: FileStore | null,
  actor: AccountForAccess,
  id: string,
  fields: PosterFields,
  picture: SentFile | null,
  at: Date,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_announcements")) return NOT_ALLOWED;
  const input = parseNewPoster(fields, campusDay(at));
  if (!input.ok) return input;
  if (picture === null) return { ok: false, error: NO_PICTURE };
  const fault = fileFault(picture, PICTURE_RULE);
  if (fault !== null) return { ok: false, error: PICTURE_FAULTS[fault] };
  if (!isUuid(id)) return POSTER_GONE;
  if (store === null) return NO_STORAGE;

  const pictureKey = await keepPicture(store, picture);
  if (pictureKey === null) return PICTURE_NOT_KEPT;
  let added = false;
  try {
    const outcome = await insertPoster(db, {
      ...input.value,
      id,
      pictureKey,
      addedBy: actor.id,
      addedAt: at,
      changedBy: actor.id,
      changedAt: at,
    });
    added = outcome.added;
    return outcome.answer;
  } finally {
    if (!added) await dropPicture(store, pictureKey);
  }
}
