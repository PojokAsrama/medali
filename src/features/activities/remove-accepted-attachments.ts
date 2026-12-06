import { and, eq, not } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { activityClarifications } from "@/db/schema";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { PROOF_SOURCES } from "@/proof-files/proof-sources";
import { countKept, removeKept } from "@/proof-files/remove-kept";
import {
  CLARIFICATION_NOT_FOUND,
  type ClarificationAnswer,
} from "./clarification-decision";
import { readCard } from "./decide-clarification";
import { REMOVABLE_ATTACHMENT_STATUS } from "./removable-proofs";

export const REMOVE_ATTACHMENT_NOT_ALLOWED =
  "Anda tidak berhak menghapus lampiran klarifikasi.";
export const ATTACHMENT_NOT_REMOVABLE =
  "Hanya lampiran klarifikasi yang sudah diterima yang dapat dihapus.";
export const NO_ATTACHMENT_STORAGE =
  "Penyimpanan berkas tidak tersedia di sini. Tidak ada lampiran yang dihapus.";
export const ATTACHMENT_REMOVAL_STOPPED =
  "Penghapusan berhenti sebelum selesai. Tekan Hapus semua lampiran diterima lagi untuk menyelesaikannya.";
export const ATTACHMENT_REMOVED = "Lampiran dihapus.";

const ATTACHMENTS = PROOF_SOURCES.activity_clarification;

/** A clarification whose attachment may be removed: accepted, of a schedule that stands. */
const REMOVABLE = and(
  eq(activityClarifications.status, REMOVABLE_ATTACHMENT_STATUS),
  not(ATTACHMENTS.isScheduleRemoved),
);

/**
 * How many accepted attachments are still kept in the storage, those
 * marked by a press that stopped among them: what "Hapus semua lampiran
 * diterima (n)" would remove.
 */
export function countKeptAcceptedAttachments(db: Database): Promise<number> {
  return countKept(db, ATTACHMENTS, REMOVABLE);
}

/**
 * "Hapus semua lampiran diterima (n)": removes every accepted attachment
 * still kept from the file storage, as "Hapus lampiran" does for one.
 * Anyone without the right is refused before anything is read. Gives
 * back how many attachments went.
 */
export async function removeAllAcceptedAttachments(
  db: Database,
  store: FileStore | null,
  account: AccountForAccess,
  at: Date,
): Promise<Parsed<number>> {
  if (!may(account.roles, "remove_accepted_clarification_files")) {
    return { ok: false, error: REMOVE_ATTACHMENT_NOT_ALLOWED };
  }
  if (store === null) return { ok: false, error: NO_ATTACHMENT_STORAGE };
  const removed = await removeKept(
    db,
    store,
    ATTACHMENTS,
    REMOVABLE,
    undefined,
    {
      by: account.id,
      at,
    },
  );
  if (removed === "stopped") {
    return { ok: false, error: ATTACHMENT_REMOVAL_STOPPED };
  }
  return { ok: true, value: removed };
}

function refused(error: string): ClarificationAnswer {
  return { state: { error, done: null }, card: null };
}

/**
 * "Hapus lampiran" on one card: removes the attachment of an accepted
 * clarification from the file storage, while the clarification keeps
 * its decision. Anyone without the right is refused before anything is
 * read, and so is a clarification that is not accepted. The answer holds
 * the card as it stands afterwards. `clarificationId` comes from outside
 * and is not trusted.
 */
export async function removeAcceptedAttachment(
  db: Database,
  store: FileStore | null,
  account: AccountForAccess,
  clarificationId: string,
  at: Date,
): Promise<ClarificationAnswer> {
  if (!may(account.roles, "remove_accepted_clarification_files")) {
    return refused(REMOVE_ATTACHMENT_NOT_ALLOWED);
  }
  if (!isUuid(clarificationId)) return refused(CLARIFICATION_NOT_FOUND);
  const before = await readCard(db, clarificationId, store !== null);
  if (before === null) return refused(CLARIFICATION_NOT_FOUND);
  if (before.status !== REMOVABLE_ATTACHMENT_STATUS) {
    const state = { error: ATTACHMENT_NOT_REMOVABLE, done: null };
    return { state, card: before };
  }
  if (store === null) {
    return {
      state: { error: NO_ATTACHMENT_STORAGE, done: null },
      card: before,
    };
  }
  const ofCard = eq(activityClarifications.id, clarificationId);
  const removed = await removeKept(db, store, ATTACHMENTS, REMOVABLE, ofCard, {
    by: account.id,
    at,
  });
  const card = await readCard(db, clarificationId, true);
  if (removed === "stopped") {
    return { state: { error: ATTACHMENT_REMOVAL_STOPPED, done: null }, card };
  }
  return { state: { error: null, done: ATTACHMENT_REMOVED }, card };
}
