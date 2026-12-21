"use server";

import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { sentCsvFile } from "@/files/sent-csv-file";
import type { Parsed } from "@/parsed";
import { previewViolationFile } from "./violation-file-check";
import type { ViolationFilePreview } from "./violation-file-preview";

/**
 * The signed-in account when it may upload violation files. Any other is
 * refused before anything of what it sent is read.
 */
async function uploader(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "upload_dorm_violation_files"))
    forbidden();
  return account;
}

/** "Unggah berkas": what a picked file would do. Saves nothing. */
export async function previewViolationFileAction(
  form: FormData,
): Promise<Parsed<ViolationFilePreview>> {
  const actor = await uploader();
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  return previewViolationFile(database(), actor, file.value);
}
