"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { sentCsvFile } from "@/files/sent-csv-file";
import type { Parsed } from "@/parsed";
import { text } from "@/ui/form-data";
import { GRADE_ADDRESS } from "./grade-address";
import { previewHistoricalFile } from "./historical-file-check";
import type { HistoricalFilePreview } from "./historical-file-preview";
import { saveHistoricalGrades } from "./save-historical-grades";

/**
 * The signed-in account when it may close a semester. Any other is
 * refused before anything of what it sent is read.
 */
async function uploader(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "close_semesters")) forbidden();
  return account;
}

/** "Unggah nilai historis": what a picked file would do for the period picked. Saves nothing. */
export async function previewHistoricalFileAction(
  form: FormData,
): Promise<Parsed<HistoricalFilePreview>> {
  const actor = await uploader();
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  return previewHistoricalFile(
    database(),
    actor,
    text(form, "periodId"),
    file.value,
  );
}

/**
 * "Simpan (n) baris": the file is read and checked again by the server.
 * `id` is the key the screen made for the file; `periodId` is the period
 * picked for the whole file.
 */
export async function saveHistoricalFileAction(
  form: FormData,
): Promise<Parsed<string>> {
  const actor = await uploader();
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  const saved = await saveHistoricalGrades(
    database(),
    actor,
    text(form, "id"),
    text(form, "periodId"),
    file.value,
  );
  if (!saved.ok) return saved;
  revalidatePath(GRADE_ADDRESS);
  return saved;
}
