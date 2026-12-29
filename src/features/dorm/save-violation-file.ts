import { count, eq, sql } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormViolationChanges,
  dormViolations,
  dormViolationUploads,
} from "@/db/schema";
import { brokeUniqueRule } from "@/db/unique-violation";
import { WRITTEN_NOW } from "@/db/written-now";
import type { SentFile } from "@/files/file-check";
import { type UploadMark, uploadMarkOf } from "@/files/upload-mark";
import type { Parsed } from "@/parsed";
import { lockAbsences } from "./violation-batch";
import type { ReadyViolationRow } from "./violation-file";
import {
  checkViolationFile,
  NOT_ALLOWED_TO_UPLOAD,
} from "./violation-file-check";

/** What "Simpan (n) baris" tells the one who saved. */
export interface SavedViolationFile {
  /** How many rows were saved. */
  saved: number;
}

export const NOTHING_TO_SAVE = {
  ok: false,
  error:
    "Tidak ada baris yang bisa disimpan. Periksa berkas, lalu unggah lagi.",
} as const;

/**
 * What a save answers when its key is that of an upload it did not just
 * add, another file or another account's, or of a list of the form.
 */
export const FILE_ALREADY_SENT = {
  ok: false,
  error:
    "Berkas ini sudah pernah terkirim, jadi tidak disimpan lagi. Muat ulang halaman, periksa Riwayat unggahan, lalu unggah lagi bila masih perlu.",
} as const;

/** What a save answers when another upload took one of its id_bam meanwhile. */
export const ID_BAM_TAKEN_MEANWHILE = {
  ok: false,
  error:
    "Sebagian baris baru saja diunggah orang lain, jadi berkas ini tidak disimpan. Unggah lagi: baris yang sudah tersimpan akan dilewati.",
} as const;

/** The database's rule that two violations in force never share an id_bam. */
const ID_BAM_RULE = "dorm_violations_bam_id_in_force";

/** What "Simpan (n) baris" says once the rows are saved. */
export function savedFileMessage(saved: SavedViolationFile): string {
  return `${saved.saved.toLocaleString("id-ID")} baris tersimpan.`;
}

interface Upload extends UploadMark {
  id: string;
}

/**
 * Holds the key of an upload until the transaction ends. A list of the
 * form keeps the same kind of key on its rows, which no rule of the
 * table keeps once.
 */
async function lockUploadKey(tx: Database, key: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}

/**
 * The answer to a key that is taken: the same file sent again by the
 * same account is answered as its first save. Any other is refused.
 */
async function answerTaken(
  tx: Database,
  actor: AccountForAccess,
  upload: Upload,
): Promise<Parsed<SavedViolationFile> | null> {
  const [kept] = await tx
    .select()
    .from(dormViolationUploads)
    .where(eq(dormViolationUploads.id, upload.id));
  if (!kept) return null;
  const isSame =
    kept.enteredBy === actor.id && kept.fingerprint === upload.fingerprint;
  if (!isSame) return FILE_ALREADY_SENT;
  const [rows] = await tx
    .select({ saved: count() })
    .from(dormViolations)
    .where(eq(dormViolations.uploadId, upload.id));
  return { ok: true, value: { saved: rows?.saved ?? 0 } };
}

/** Whether a list of the form has the key. */
async function isListKey(tx: Database, key: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: dormViolations.id })
    .from(dormViolations)
    .where(eq(dormViolations.batchId, key))
    .limit(1);
  return row !== undefined;
}

async function addRows(
  tx: Database,
  actor: AccountForAccess,
  uploadId: string,
  ready: ReadyViolationRow[],
  moment: Date,
): Promise<void> {
  const added = await tx
    .insert(dormViolations)
    .values(
      ready.map((row) => ({
        batchId: uploadId,
        uploadId,
        bamId: row.idBam,
        studentId: row.studentId,
        dorm: row.dorm,
        day: row.day,
        reason: row.reason,
        typeId: row.typeId,
        points: row.points,
        punishment: row.punishment,
        otherPunishment: row.otherPunishment,
        announcedAt: row.announcedAt,
        enteredBy: actor.id,
        enteredAt: moment,
      })),
    )
    .returning({ id: dormViolations.id });
  await tx.insert(dormViolationChanges).values(
    added.map(({ id }) => ({
      violationId: id,
      changedBy: actor.id,
      changedAt: WRITTEN_NOW,
      action: "entered" as const,
    })),
  );
}

async function save(
  tx: Database,
  actor: AccountForAccess,
  upload: Upload,
  file: SentFile,
  moment: Date,
): Promise<Parsed<SavedViolationFile>> {
  // A second press waits here for the first to end, then adds nothing.
  await lockUploadKey(tx, upload.id);
  const taken = await answerTaken(tx, actor, upload);
  if (taken) return taken;
  if (await isListKey(tx, upload.id)) return FILE_ALREADY_SENT;
  await lockAbsences(tx);
  const rows = await checkViolationFile(tx, actor, file, moment);
  if (!rows.ok) return rows;
  const { ready } = rows.value;
  if (ready.length === 0) return NOTHING_TO_SAVE;
  await tx
    .insert(dormViolationUploads)
    .values({ ...upload, enteredBy: actor.id, enteredAt: moment });
  await addRows(tx, actor, upload.id, ready, moment);
  return { ok: true, value: { saved: ready.length } };
}

/**
 * "Simpan (n) baris": keeps every ready row of a violation file of BAM
 * vercel as a violation of its own, as the form does: in the dorm its
 * resident lives in today, with its type's name as Alasan, the points
 * and the Hukuman of the file whatever its type gives in Medali,
 * announced at the hour of the file, which may have passed. All are tied
 * to one upload, each with its id_bam and a line in the log. The file is
 * read and checked again here: what the screen showed is not trusted. A
 * row whose id_bam a violation in force has already is skipped. The
 * whole file is kept in one go, or nothing of it. Refused for a role
 * other than BAM - KI and BAM - Kabid Sisfo, and for a file with no row
 * to save. `id` is the key the screen made for the file: a file sent
 * twice is kept once, and the second press is answered as the first.
 */
export async function saveViolationFile(
  db: Database,
  actor: AccountForAccess,
  id: string,
  file: SentFile,
  moment: Date = new Date(),
): Promise<Parsed<SavedViolationFile>> {
  if (!may(actor.roles, "upload_dorm_violation_files")) {
    return NOT_ALLOWED_TO_UPLOAD;
  }
  if (!isUuid(id)) return FILE_ALREADY_SENT;
  const upload = { id, ...uploadMarkOf(file) };
  try {
    return await db.transaction((tx) => save(tx, actor, upload, file, moment));
  } catch (error) {
    if (brokeUniqueRule(error, ID_BAM_RULE)) return ID_BAM_TAKEN_MEANWHILE;
    throw error;
  }
}
