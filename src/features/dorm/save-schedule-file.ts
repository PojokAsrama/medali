import { eq, sql } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormActivities,
  dormActivityVersions,
  dormScheduleUploads,
} from "@/db/schema";
import type { SentFile } from "@/files/file-check";
import { type UploadMark, uploadMarkOf } from "@/files/upload-mark";
import type { Parsed } from "@/parsed";
import type { ActivityInput } from "./activity-input";
import { ACTIVITIES_NOT_ALLOWED } from "./activity-messages";
import {
  markChanged,
  putDaysOff,
  readCurrentVersion,
  versionParts,
} from "./activity-store";
import { writeVersion } from "./change-activity";
import type { ComparedActivity, ScheduleOutcome } from "./schedule-comparison";
import { checkScheduleFile, mayUploadSchedule } from "./schedule-file-check";

/** How many activities a schedule file added and changed. */
export interface SavedSchedule {
  added: number;
  changed: number;
}

export const NO_ACTIVITY_TO_SAVE = {
  ok: false,
  error: "Tidak ada kegiatan baru atau berubah di berkas ini.",
} as const;

/** A key of another file or another account's upload. */
export const SCHEDULE_ALREADY_SENT = {
  ok: false,
  error:
    "Berkas ini sudah pernah terkirim, jadi tidak disimpan lagi. Muat ulang halaman, periksa Riwayat unggahan jadwal, lalu unggah lagi bila masih perlu.",
} as const;

/** What "Simpan (n) kegiatan" says once the file is saved. */
export function savedScheduleMessage({
  added,
  changed,
}: SavedSchedule): string {
  return `Jadwal tersimpan: ${added.toLocaleString("id-ID")} kegiatan baru, ${changed.toLocaleString("id-ID")} diubah.`;
}

interface Upload extends UploadMark {
  id: string;
}

/**
 * Lets one schedule file in at a time, and holds every activity until the
 * transaction ends, so none is changed or removed by its form between the
 * comparison and the save.
 */
async function lockSchedule(tx: Database): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended('dorm_schedule_upload', 0))`,
  );
  await tx
    .select({ id: dormActivities.id })
    .from(dormActivities)
    .orderBy(dormActivities.id)
    .for("update");
}

/**
 * The answer to a key that is taken: the same file sent again by the
 * same account is answered as its first save. Any other is refused.
 */
async function answerTaken(
  tx: Database,
  actorId: string,
  upload: Upload,
): Promise<Parsed<SavedSchedule> | null> {
  const [kept] = await tx
    .select()
    .from(dormScheduleUploads)
    .where(eq(dormScheduleUploads.id, upload.id));
  if (!kept) return null;
  const isSame =
    kept.enteredBy === actorId && kept.fingerprint === upload.fingerprint;
  if (!isSame) return SCHEDULE_ALREADY_SENT;
  return { ok: true, value: { added: kept.added, changed: kept.changed } };
}

/** Adds an activity that is shown from today on, whatever day it is valid from. */
async function add(
  tx: Database,
  actorId: string,
  bamCode: string,
  input: ActivityInput,
  today: string,
): Promise<void> {
  const id = crypto.randomUUID();
  await tx
    .insert(dormActivities)
    .values({ id, bamCode, changedAt: new Date(), changedBy: actorId });
  await tx
    .insert(dormActivityVersions)
    .values({ ...versionParts(input), activityId: id, shownFrom: today });
  await putDaysOff(tx, id, input.daysOff);
}

/** Changes an activity from today on, as its form does, and keeps its code. */
async function change(
  tx: Database,
  actorId: string,
  bamCode: string,
  outcome: Extract<ScheduleOutcome, { result: "changed" }>,
  today: string,
): Promise<void> {
  const { id, input, hasNewValues } = outcome;
  if (hasNewValues) {
    const current = await readCurrentVersion(tx, id);
    if (current === null) throw new Error("The activity has no version.");
    await writeVersion(tx, current, input, today);
  }
  await putDaysOff(tx, id, input.daysOff);
  await tx
    .update(dormActivities)
    .set({ bamCode })
    .where(eq(dormActivities.id, id));
  await markChanged(tx, id, actorId);
}

async function saveAll(
  tx: Database,
  actorId: string,
  compared: readonly ComparedActivity[],
  today: string,
): Promise<SavedSchedule> {
  const saved = { added: 0, changed: 0 };
  for (const { code, outcome } of compared) {
    if (outcome.result === "new") {
      await add(tx, actorId, code, outcome.input, today);
      saved.added += 1;
    }
    if (outcome.result === "changed") {
      await change(tx, actorId, code, outcome, today);
      saved.changed += 1;
    }
  }
  return saved;
}

async function save(
  tx: Database,
  actorId: string,
  upload: Upload,
  file: SentFile,
  moment: Date,
): Promise<Parsed<SavedSchedule>> {
  // A second press waits here for the first to end, then changes nothing.
  await lockSchedule(tx);
  const taken = await answerTaken(tx, actorId, upload);
  if (taken) return taken;
  const today = campusDay(moment);
  const compared = await checkScheduleFile(tx, file, today);
  if (!compared.ok) return compared;
  const saved = await saveAll(tx, actorId, compared.value, today);
  if (saved.added + saved.changed === 0) return NO_ACTIVITY_TO_SAVE;
  await tx
    .insert(dormScheduleUploads)
    .values({ ...upload, ...saved, enteredBy: actorId, enteredAt: moment });
  return { ok: true, value: saved };
}

/**
 * "Simpan (n) kegiatan": adds the new activities of a schedule file of
 * BAM vercel and changes the changed ones, from today on: the days gone
 * by keep what they showed. The file is read and compared again here:
 * what the screen showed is not trusted. The whole file is kept in one
 * go, or nothing of it. Refused for a role other than Pengelola Asrama,
 * BAM - BPHK and BAM - Kabid Sisfo, and for a file with nothing new or
 * changed. `id` is the key the screen made for the file: a file sent
 * twice is kept once, and the second press is answered as the first.
 */
export async function saveScheduleFile(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  id: string,
  file: SentFile,
  moment: Date = new Date(),
): Promise<Parsed<SavedSchedule>> {
  if (!mayUploadSchedule(actor)) return ACTIVITIES_NOT_ALLOWED;
  if (!isUuid(id)) return SCHEDULE_ALREADY_SENT;
  const upload = { id, ...uploadMarkOf(file) };
  return db.transaction((tx) => save(tx, actor.id, upload, file, moment));
}
