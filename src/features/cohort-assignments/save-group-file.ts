import type { Database } from "@/db/connect";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import type { DraftKey } from "./draft-change-input";
import { numberFileGroups } from "./group-file";
import { checkSentGroupFile } from "./group-file-check";
import { replaceDraft } from "./replace-draft";

type Actor = Parameters<typeof replaceDraft>[1];

const NO_GROUP = {
  ok: false,
  error:
    "Tidak ada kelompok yang bisa disimpan dari berkas ini. Perbaiki baris yang dilewati, lalu unggah lagi.",
} as const;

/**
 * "Simpan" of a groups file: the file is read and checked again here,
 * and its groups, named as the file names them and with no mentor, take
 * the place of the whole draft of the angkatan; see `replaceDraft`. The
 * new students the file leaves out stay without a group. Refused for a
 * file that keeps no group.
 */
export function saveGroupFile(
  db: Database,
  actor: Actor,
  key: DraftKey,
  file: SentFile,
): Promise<Parsed<number>> {
  return replaceDraft(db, actor, key, async (tx) => {
    const rows = await checkSentGroupFile(tx, key.cohortYear, file);
    if (!rows.ok) return rows;
    if (rows.value.groups.length === 0) return NO_GROUP;
    return { ok: true, value: numberFileGroups(rows.value.groups) };
  });
}
