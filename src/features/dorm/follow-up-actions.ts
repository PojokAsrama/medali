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
import { closeFollowUp } from "./close-follow-up";
import type { FollowUpFilePreview } from "./follow-up-file";
import { previewFollowUpFile } from "./follow-up-file-check";
import { saveFollowUpFile } from "./save-follow-up-file";

/**
 * The signed-in account when it may upload the files of BAM vercel. Any
 * other is refused before anything of what it sent is read.
 */
async function uploader(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "upload_dorm_violation_files"))
    forbidden();
  return account;
}

/** The signed-in account when it may close a follow-up not carried out. */
async function closer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "close_dorm_follow_ups")) forbidden();
  return account;
}

/** "Unggah tindak lanjut mingguan": what a picked file would do. Saves nothing. */
export async function previewFollowUpFileAction(
  form: FormData,
): Promise<Parsed<FollowUpFilePreview>> {
  const actor = await uploader();
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  return previewFollowUpFile(database(), actor, file.value);
}

/** "Simpan (n) baris": the file is read and checked again by the server. */
export async function saveFollowUpFileAction(
  form: FormData,
): Promise<Parsed<string>> {
  const actor = await uploader();
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  const saved = await saveFollowUpFile(database(), actor, file.value);
  if (!saved.ok) return saved;
  revalidatePath("/", "layout");
  return {
    ok: true,
    value: `${saved.value.toLocaleString("id-ID")} pelanggaran ditandai belum dilaksanakan.`,
  };
}

/**
 * "Sudah dilaksanakan" on a violation, once confirmed. Who closed it is
 * the signed-in account, never a field. Every page is read again
 * whatever the answer: a refusal often means the row is out of date.
 */
export async function closeFollowUpAction(
  violationId: string,
): Promise<FormState> {
  const actor = await closer();
  const closed = await closeFollowUp(
    database(),
    actor,
    violationId,
    new Date(),
  );
  revalidatePath("/", "layout");
  if (!closed.ok) return { error: closed.error, done: null };
  return { error: null, done: "Ditandai sudah dilaksanakan." };
}
