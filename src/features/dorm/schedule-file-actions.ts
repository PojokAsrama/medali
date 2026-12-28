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
import { savedScheduleMessage, saveScheduleFile } from "./save-schedule-file";
import { previewScheduleFile } from "./schedule-file-check";
import type { SchedulePreview } from "./schedule-file-preview";

/**
 * The signed-in account when it may upload a schedule file. Any other is
 * refused before anything of what it sent is read.
 */
async function uploader(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_dorm_activities")) forbidden();
  return account;
}

/** "Unggah jadwal": what a picked file would do. Saves nothing. */
export async function previewScheduleFileAction(
  form: FormData,
): Promise<Parsed<SchedulePreview>> {
  const actor = await uploader();
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  return previewScheduleFile(database(), actor, file.value);
}

/** "Simpan (n) kegiatan": the file is read and compared again by the server. */
export async function saveScheduleFileAction(
  form: FormData,
): Promise<Parsed<string>> {
  const actor = await uploader();
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  const id = text(form, "id");
  const saved = await saveScheduleFile(database(), actor, id, file.value);
  if (!saved.ok) return saved;
  revalidatePath("/", "layout");
  return { ok: true, value: savedScheduleMessage(saved.value) };
}
