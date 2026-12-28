import { and, eq, inArray, isNull } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormViolationAppeals,
  dormViolationChanges,
  dormViolations,
  dormViolationUploads,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import { isOwnRecord } from "./own-record";
import { keptRemovalReason, removalReasonFault } from "./removal-rules";
import { REMOVAL_FIELDS } from "./remove-violation";
import { isUploadCancellable, rowCancelStep } from "./upload-cancel-rules";
import { APPEAL_OF_VIOLATION } from "./violation-announcement";
import { NOT_ALLOWED_TO_UPLOAD } from "./violation-file-check";

function refusal(error: string) {
  return { ok: false, error } as const;
}

export const UPLOAD_NOT_FOUND = refusal(
  "Unggahan ini tidak ditemukan. Muat ulang halaman.",
);

export const UPLOAD_ALREADY_CANCELLED = refusal(
  "Unggahan ini sudah dibatalkan. Muat ulang halaman.",
);

export const UPLOAD_CANCEL_TOO_LATE = refusal(
  "Batas waktu membatalkan unggahan ini sudah lewat: unggahan dapat dibatalkan dalam 7 hari sejak disimpan. Hapus pelanggaran yang salah satu per satu dengan Hapus (salah input) bila masih bisa.",
);

export const UPLOAD_HAS_REDUCED = refusal(
  "Unggahan ini tidak dapat dibatalkan: ada pelanggarannya yang sudah dikurangi Pengelola Asrama.",
);

export const UPLOAD_HAS_CLEARED = refusal(
  "Unggahan ini tidak dapat dibatalkan: ada pelanggarannya yang sudah diputihkan karena advokasinya diterima BAM. Batalkan pemutihannya dulu.",
);

export const UPLOAD_IN_LETTER = refusal(
  "Unggahan ini tidak dapat dibatalkan: ada pelanggarannya yang sudah dihitung dalam SP yang terbit.",
);

export const UPLOAD_HAS_OWN_RECORD = refusal(
  "Unggahan ini tidak dapat Anda batalkan: ada pelanggaran Anda sendiri di dalamnya. Minta anggota BAM - KI atau BAM - Kabid Sisfo lain membatalkannya.",
);

/** A cancel as the form sends it: nothing in it is trusted. */
export interface SentUploadCancel {
  uploadId: unknown;
  reason: unknown;
}

/** What "Batalkan" tells the one who cancelled. */
export interface CancelledUpload {
  fileName: string;
  /** How many rows it took out. */
  rows: number;
}

interface CheckedCancel {
  id: string;
  reason: string;
}

function checked(sent: SentUploadCancel): Parsed<CheckedCancel> {
  const { uploadId, reason } = sent;
  if (typeof uploadId !== "string" || !isUuid(uploadId)) {
    return UPLOAD_NOT_FOUND;
  }
  const text = typeof reason === "string" ? reason : "";
  const fault = removalReasonFault(text);
  if (fault !== null) return { ok: false, error: fault };
  return { ok: true, value: { id: uploadId, reason: keptRemovalReason(text) } };
}

/**
 * The upload, held until the transaction ends, so of two cancels at the
 * same moment the second waits for the first, then finds it cancelled.
 */
async function lockUpload(tx: Database, id: string) {
  const [found] = await tx
    .select()
    .from(dormViolationUploads)
    .where(eq(dormViolationUploads.id, id))
    .for("update");
  return found ?? null;
}

/** The rows of the upload still in force, held until the transaction ends. */
async function lockRowsInForce(tx: Database, uploadId: string) {
  return tx
    .select({
      ...REMOVAL_FIELDS,
      id: dormViolations.id,
    })
    .from(dormViolations)
    .leftJoin(dormViolationAppeals, APPEAL_OF_VIOLATION)
    .where(
      and(
        eq(dormViolations.uploadId, uploadId),
        isNull(dormViolations.removedAt),
        isNull(dormViolations.cancelledAt),
      ),
    )
    .for("update", { of: dormViolations });
}

async function markAndLog(
  tx: Database,
  actorId: string,
  sent: CheckedCancel,
  ids: { removed: string[]; cancelled: string[] },
  now: Date,
): Promise<void> {
  if (ids.removed.length > 0) {
    await tx
      .update(dormViolations)
      .set({ removedBy: actorId, removedAt: now, removalReason: sent.reason })
      .where(inArray(dormViolations.id, ids.removed));
  }
  if (ids.cancelled.length > 0) {
    await tx
      .update(dormViolations)
      .set({ cancelledBy: actorId, cancelledAt: now })
      .where(inArray(dormViolations.id, ids.cancelled));
  }
  const lines = [
    ...ids.removed.map((id) => ({ id, action: "removed" as const })),
    ...ids.cancelled.map((id) => ({ id, action: "cancelled" as const })),
  ];
  if (lines.length === 0) return;
  await tx.insert(dormViolationChanges).values(
    lines.map(({ id, action }) => ({
      violationId: id,
      changedBy: actorId,
      changedAt: WRITTEN_NOW,
      action,
    })),
  );
}

async function cancel(
  tx: Database,
  actor: AccountForAccess,
  sent: CheckedCancel,
  now: Date,
): Promise<Parsed<CancelledUpload>> {
  const upload = await lockUpload(tx, sent.id);
  if (upload === null) return UPLOAD_NOT_FOUND;
  if (upload.cancelledAt !== null) return UPLOAD_ALREADY_CANCELLED;
  if (!isUploadCancellable(upload, now)) return UPLOAD_CANCEL_TOO_LATE;
  const rows = await lockRowsInForce(tx, sent.id);
  const ids = { removed: [] as string[], cancelled: [] as string[] };
  if (rows.some((row) => isOwnRecord(actor.studentId, row.studentId))) {
    return UPLOAD_HAS_OWN_RECORD;
  }
  for (const row of rows) {
    const step = rowCancelStep(row, now);
    if (step === "reduced") return UPLOAD_HAS_REDUCED;
    if (step === "cleared") return UPLOAD_HAS_CLEARED;
    if (step === "in_letter") return UPLOAD_IN_LETTER;
    if (step === "remove") ids.removed.push(row.id);
    if (step === "cancel") ids.cancelled.push(row.id);
  }
  await markAndLog(tx, actor.id, sent, ids, now);
  await tx
    .update(dormViolationUploads)
    .set({ cancelledBy: actor.id, cancelledAt: now, cancelReason: sent.reason })
    .where(eq(dormViolationUploads.id, sent.id));
  return {
    ok: true,
    value: { fileName: upload.fileName, rows: rows.length },
  };
}

/**
 * "Batalkan" on an upload of a violation file, once confirmed with an
 * Alasan: every row of it still in force leaves the announcement, the
 * records and every count. One announced is removed as "Hapus (salah
 * input)" does, with the Alasan, and one not announced yet is cancelled
 * as "Batalkan" on Jadwal publikasi does; each gets a line in the log,
 * and the upload is marked with the Alasan, who and when. Their id_bam
 * may then be uploaded again. Only BAM - KI and BAM - Kabid Sisfo, within
 * 7 days of the saving, by the server's clock `now`. Refused whole, with
 * nothing changed, when a row is about the one cancelling, was reduced by Pengelola Asrama, cleared or counted
 * in an SP issued already. What was sent comes from outside and is not
 * trusted.
 */
export async function cancelViolationUpload(
  db: Database,
  actor: AccountForAccess,
  sent: SentUploadCancel,
  now: Date,
): Promise<Parsed<CancelledUpload>> {
  if (!may(actor.roles, "upload_dorm_violation_files")) {
    return NOT_ALLOWED_TO_UPLOAD;
  }
  const cancelling = checked(sent);
  if (!cancelling.ok) return cancelling;
  return db.transaction((tx) => cancel(tx, actor, cancelling.value, now));
}
