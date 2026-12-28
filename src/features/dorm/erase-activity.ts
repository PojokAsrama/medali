import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormActivities,
  dormActivityDaysOff,
  dormActivityErasures,
  dormActivityVersions,
  dormAttendanceChanges,
  dormAttendanceCounts,
  dormAttendanceMarks,
  dormClarificationChanges,
  dormClarifications,
  dormDayActivities,
  dormFloorAttendances,
} from "@/db/schema";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import {
  ACTIVITY_NOT_FOUND,
  CLARIFICATION_WAITING,
  COUNTED_DAYS_CHANGED,
  ERASE_NOT_ALLOWED,
} from "./activity-messages";

/** What went with an activity removed with its history. */
export interface Erased {
  name: string;
  countedDays: number;
}

/** The clarification statuses that still wait for a decision. */
const WAITING: readonly string[] = ["submitted", "verified"];

/**
 * The name the activity has now, of any activity, a removed one too,
 * held until the transaction ends so no count or change runs meanwhile.
 */
async function lockedName(tx: Database, id: string): Promise<string | null> {
  const [kept] = await tx
    .select({ id: dormActivities.id })
    .from(dormActivities)
    .where(eq(dormActivities.id, id))
    .for("update");
  if (!kept) return null;
  const [version] = await tx
    .select({ name: dormActivityVersions.name })
    .from(dormActivityVersions)
    .where(
      and(
        eq(dormActivityVersions.activityId, id),
        isNull(dormActivityVersions.shownUntil),
      ),
    );
  return version?.name ?? null;
}

/**
 * The counts of the activity, held until the transaction ends: a
 * clarification sent for one meanwhile waits, and is then seen.
 */
async function lockedCountIds(tx: Database, id: string): Promise<string[]> {
  const counts = await tx
    .select({ id: dormAttendanceCounts.id })
    .from(dormAttendanceCounts)
    .where(eq(dormAttendanceCounts.activityId, id))
    .for("update");
  return counts.map((each) => each.id);
}

async function readClarifications(tx: Database, countIds: string[]) {
  if (countIds.length === 0) return [];
  return tx
    .select({
      id: dormClarifications.id,
      status: dormClarifications.status,
      fileKey: dormClarifications.fileKey,
    })
    .from(dormClarifications)
    .where(inArray(dormClarifications.countId, countIds));
}

/** Deletes the clarifications with their log. */
async function deleteClarifications(
  tx: Database,
  ids: string[],
): Promise<void> {
  if (ids.length === 0) return;
  await tx
    .delete(dormClarificationChanges)
    .where(inArray(dormClarificationChanges.clarificationId, ids));
  await tx
    .delete(dormClarifications)
    .where(inArray(dormClarifications.id, ids));
}

/**
 * Deletes the counts with their marks, floors and log. A violation
 * scheduled from one stays, and no longer names it.
 */
async function deleteCounts(tx: Database, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await tx
    .delete(dormAttendanceChanges)
    .where(inArray(dormAttendanceChanges.countId, ids));
  await tx
    .delete(dormFloorAttendances)
    .where(inArray(dormFloorAttendances.countId, ids));
  await tx
    .delete(dormAttendanceMarks)
    .where(inArray(dormAttendanceMarks.countId, ids));
  await tx
    .delete(dormAttendanceCounts)
    .where(inArray(dormAttendanceCounts.id, ids));
}

async function deleteActivity(tx: Database, id: string): Promise<void> {
  await tx
    .delete(dormDayActivities)
    .where(eq(dormDayActivities.activityId, id));
  await tx
    .delete(dormActivityDaysOff)
    .where(eq(dormActivityDaysOff.activityId, id));
  await tx
    .delete(dormActivityVersions)
    .where(eq(dormActivityVersions.activityId, id));
  await tx.delete(dormActivities).where(eq(dormActivities.id, id));
}

interface Erasure {
  actorId: string;
  id: string;
  /** The counted dates the question named. */
  countedDays: number;
}

type ErasedIn = Erased & { fileKeys: string[] };

/** Erases in one transaction, and gives the file keys that are to go. */
async function eraseIn(
  tx: Database,
  erasure: Erasure,
): Promise<Parsed<ErasedIn>> {
  const name = await lockedName(tx, erasure.id);
  if (name === null) return ACTIVITY_NOT_FOUND;
  const countIds = await lockedCountIds(tx, erasure.id);
  if (countIds.length !== erasure.countedDays) return COUNTED_DAYS_CHANGED;
  const clarifications = await readClarifications(tx, countIds);
  const isWaiting = clarifications.some((each) =>
    WAITING.includes(each.status),
  );
  if (isWaiting) return CLARIFICATION_WAITING;

  // Written first: only this line lets the database delete the log lines.
  await tx.insert(dormActivityErasures).values({
    activityId: erasure.id,
    activityName: name,
    countedDays: countIds.length,
    erasedBy: erasure.actorId,
  });
  await deleteClarifications(
    tx,
    clarifications.map((each) => each.id),
  );
  await deleteCounts(tx, countIds);
  await deleteActivity(tx, erasure.id);
  const fileKeys: string[] = [];
  for (const { fileKey } of clarifications) {
    if (fileKey !== null) fileKeys.push(fileKey);
  }
  return {
    ok: true,
    value: { name, countedDays: countIds.length, fileKeys },
  };
}

/**
 * Removes the files of the erased clarifications from the storage. Their
 * rows are gone, so no file is served again whatever happens here: a
 * storage that fails leaves files nobody can open, and the cause is
 * logged, which names no person and no key.
 */
async function removeFiles(
  store: FileStore | null,
  keys: string[],
): Promise<void> {
  if (store === null || keys.length === 0) return;
  try {
    await Promise.all(keys.map((key) => store.remove(key)));
  } catch (error) {
    console.error("Clarification files of an erased activity stayed.", error);
  }
}

/**
 * "Hapus beserta riwayat": removes a dorm activity from every date, the
 * days gone by among them, with all its versions and days off, its
 * counts with their marks, floors and log, and its closed clarifications
 * with their log and files. A line in a log that cannot be changed keeps
 * who did it, when, its name and how many counted dates went; the counts
 * themselves are not kept. BAM - Kabid Sisfo only. Refused while a
 * clarification of it waits for a decision, and when the counted dates
 * are no longer as many as the question named.
 */
export async function eraseActivity(
  db: Database,
  store: FileStore | null,
  actor: Pick<Account, "id" | "roles">,
  id: string,
  countedDays: number,
): Promise<Parsed<Erased>> {
  if (!may(actor.roles, "erase_dorm_activities")) return ERASE_NOT_ALLOWED;
  if (!isUuid(id)) return ACTIVITY_NOT_FOUND;
  const erasure = { actorId: actor.id, id, countedDays };
  const erased = await db.transaction((tx) => eraseIn(tx, erasure));
  if (!erased.ok) return erased;
  const { fileKeys, ...value } = erased.value;
  await removeFiles(store, fileKeys);
  return { ok: true, value };
}

/** How many dates each activity has a count of, a draft among them. */
export async function readCountedDays(
  db: Database,
): Promise<Record<string, number>> {
  const counted = await db
    .select({
      activityId: dormAttendanceCounts.activityId,
      days: count(),
    })
    .from(dormAttendanceCounts)
    .groupBy(dormAttendanceCounts.activityId);
  return Object.fromEntries(counted.map((row) => [row.activityId, row.days]));
}
