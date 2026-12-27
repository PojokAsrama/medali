"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { sentCsvFile } from "@/files/sent-csv-file";
import type { Parsed } from "@/parsed";
import type { FormState } from "@/ui/form-message";
import {
  clearViolation,
  type SentClearing,
  undoClearing,
} from "./clear-violation";
import type { ClearingFilePreview } from "./clearing-file";
import { previewClearingFile } from "./clearing-file-check";
import { CLEARING_UNDONE, clearedWords } from "./clearing-words";
import { saveClearingFile } from "./save-clearing-file";

/**
 * The signed-in account when it may clear violations and undo it:
 * Pengelola Asrama, BAM - KI and BAM - Kabid Sisfo. Any other is refused
 * before anything it sent is read.
 */
async function clearer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "clear_dorm_violations")) forbidden();
  return account;
}

/**
 * "Putihkan (advokasi diterima)" on an announced violation, once
 * confirmed. Who cleared it is the signed-in account, never a field.
 * Every page is read again whatever the answer: a refusal often means the
 * row is out of date.
 */
export async function clearViolationAction(
  sent: SentClearing,
): Promise<FormState> {
  const actor = await clearer();
  const cleared = await clearViolation(
    database(),
    actor,
    { violationId: sent.violationId, reason: sent.reason },
    new Date(),
  );
  revalidatePath("/", "layout");
  if (!cleared.ok) return { error: cleared.error, done: null };
  return { error: null, done: clearedWords(cleared.value) };
}

/** "Unggah advokasi diterima": what a picked file would do. Saves nothing. */
export async function previewClearingFileAction(
  form: FormData,
): Promise<Parsed<ClearingFilePreview>> {
  const actor = await clearer();
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  return previewClearingFile(database(), actor, file.value);
}

/** "Simpan (n) baris": the file is read and checked again by the server. */
export async function saveClearingFileAction(
  form: FormData,
): Promise<Parsed<string>> {
  const actor = await clearer();
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  const saved = await saveClearingFile(database(), actor, file.value);
  if (!saved.ok) return saved;
  revalidatePath("/", "layout");
  return {
    ok: true,
    value: `${saved.value.toLocaleString("id-ID")} pelanggaran diputihkan. SP yang sudah terbit tidak ditarik.`,
  };
}

/** "Batalkan" on a row of "Riwayat pemutihan", once confirmed. */
export async function undoClearingAction(id: string): Promise<FormState> {
  const actor = await clearer();
  const undone = await undoClearing(database(), actor, String(id));
  revalidatePath("/", "layout");
  if (!undone.ok) return { error: undone.error, done: null };
  return { error: null, done: CLEARING_UNDONE };
}
