import { eq } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { versionOf } from "@/db/row-version";
import { announcementPosters } from "@/db/schema";
import { fileFault, type SentFile } from "@/files/file-check";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { unknownProgramRefusal } from "./audience-choices";
import {
  type PosterFields,
  type PosterInput,
  parsePoster,
} from "./poster-input";
import {
  NO_STORAGE,
  NOT_ALLOWED,
  PICTURE_NOT_KEPT,
  POSTER_CHANGED,
  POSTER_GONE,
  POSTER_OUT_OF_DATE,
} from "./poster-messages";
import { PICTURE_FAULTS, PICTURE_RULE } from "./poster-picture";
import { fullDayRefusal, lockPosters } from "./poster-room";
import { dropPicture, keepPicture } from "./poster-store";

interface Change {
  id: string;
  version: string;
  input: PosterInput;
  /** Where the new picture is kept, or null to leave the picture as it is. */
  newKey: string | null;
  by: string;
  at: Date;
}

type Changed =
  | { ok: true; oldKey: string | null }
  | { ok: false; error: string };

/** The moment of a change, later than the one before, as versions differ by it. */
function nextMoment(at: Date, before: Date): Date {
  return new Date(Math.max(at.getTime(), before.getTime() + 1));
}

function saveChange(db: Database, change: Change): Promise<Changed> {
  return db.transaction(async (tx) => {
    await lockPosters(tx);
    const [poster] = await tx
      .select()
      .from(announcementPosters)
      .where(eq(announcementPosters.id, change.id));
    if (!poster) return POSTER_GONE;
    if (versionOf(poster.changedAt) !== change.version) {
      return POSTER_OUT_OF_DATE;
    }
    const unknown = await unknownProgramRefusal(tx, change.input);
    if (unknown !== null) return unknown;
    const full = await fullDayRefusal(tx, change.input, change.id);
    if (full !== null) return full;
    await tx
      .update(announcementPosters)
      .set({
        ...change.input,
        pictureKey: change.newKey ?? poster.pictureKey,
        changedBy: change.by,
        changedAt: nextMoment(change.at, poster.changedAt),
      })
      .where(eq(announcementPosters.id, change.id));
    return { ok: true, oldKey: poster.pictureKey };
  });
}

/**
 * Changes a poster, and its picture when a new one was sent. `version` is
 * the one the form was opened on: a poster someone else changed since is
 * refused. The new picture is kept first and the old one removed last, so
 * a poster never points to a picture that is gone.
 */
export async function changePoster(
  db: Database,
  store: FileStore | null,
  actor: AccountForAccess,
  id: string,
  version: string,
  fields: PosterFields,
  picture: SentFile | null,
  at: Date,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_announcements")) return NOT_ALLOWED;
  const parsed = parsePoster(fields);
  if (!parsed.ok) return parsed;
  if (!isUuid(id)) return POSTER_GONE;
  const change = { id, version, input: parsed.value, by: actor.id, at };
  if (picture === null) {
    const changed = await saveChange(db, { ...change, newKey: null });
    return changed.ok ? { ok: true, value: POSTER_CHANGED } : changed;
  }

  const fault = fileFault(picture, PICTURE_RULE);
  if (fault !== null) return { ok: false, error: PICTURE_FAULTS[fault] };
  if (store === null) return NO_STORAGE;
  const newKey = await keepPicture(store, picture);
  if (newKey === null) return PICTURE_NOT_KEPT;
  let unused: string | null = newKey;
  try {
    const changed = await saveChange(db, { ...change, newKey });
    if (!changed.ok) return changed;
    unused = changed.oldKey;
    return { ok: true, value: POSTER_CHANGED };
  } finally {
    await dropPicture(store, unused);
  }
}
