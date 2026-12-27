import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import { markCleared } from "./clear-violation";
import { acceptedReason, type ReadyClearingRow } from "./clearing-file";
import { checkClearingFile } from "./clearing-file-check";
import { CLEAR_NOT_ALLOWED } from "./clearing-messages";
import { NOTHING_TO_SAVE } from "./save-violation-file";

/** The violations of the ready rows by the Alasan each keeps. */
function idsByReason(ready: ReadyClearingRow[]): Map<string, string[]> {
  const byReason = new Map<string, string[]>();
  for (const row of ready) {
    const reason = acceptedReason(row.acceptedAt);
    const ids = byReason.get(reason) ?? [];
    ids.push(row.violationId);
    byReason.set(reason, ids);
  }
  return byReason;
}

/**
 * "Simpan (n) baris" of the file of accepted appeals: clears the
 * violation of every ready row as "Putihkan (advokasi diterima)" does,
 * with when BAM accepted its appeal as Alasan. The file is read and
 * checked again here: what the screen showed is not trusted. All of them
 * are cleared, or none. A file sent twice clears nothing twice. Refused
 * for a role other than Pengelola Asrama, BAM - KI and BAM - Kabid Sisfo,
 * and for a file with no row to save. Gives back how many were cleared.
 */
export async function saveClearingFile(
  db: Database,
  actor: AccountForAccess,
  file: SentFile,
  now: Date = new Date(),
): Promise<Parsed<number>> {
  if (!may(actor.roles, "clear_dorm_violations")) return CLEAR_NOT_ALLOWED;
  return db.transaction(async (tx) => {
    const rows = await checkClearingFile(tx, actor, file, now, true);
    if (!rows.ok) return rows;
    const { ready } = rows.value;
    if (ready.length === 0) return NOTHING_TO_SAVE;
    for (const [reason, ids] of idsByReason(ready)) {
      await markCleared(tx, actor.id, ids, reason, now);
    }
    return { ok: true, value: ready.length };
  });
}
