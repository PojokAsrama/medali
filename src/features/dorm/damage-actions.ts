"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { fileStorage } from "@/files/file-storage";
import type { Parsed } from "@/parsed";
import { text } from "@/ui/form-data";
import { cancelDamageReport } from "./cancel-damage-report";
import { DAMAGE_ADDRESS, DAMAGE_PHOTO_FILE_NAMES } from "./damage-words";
import { sendDamageRepair } from "./send-damage-repair";
import { sendDamageReport } from "./send-damage-report";
import { sentCameraPhoto } from "./sent-camera-photo";

async function damageReporter(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "report_dorm_damage")) forbidden();
  return account;
}

async function damageRepairer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "repair_dorm_damage")) forbidden();
  return account;
}

/** Who may cancel a given report is checked with the report itself. */
async function damageViewer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "view_dorm_damage")) forbidden();
  return account;
}

/**
 * "Kirim laporan" on the camera of a damage. Whose report it is comes
 * from the account, and its time from the server's clock, never a field.
 */
export async function sendDamageReportAction(
  form: FormData,
): Promise<Parsed<string>> {
  const account = await damageReporter();
  const photo = await sentCameraPhoto(form, DAMAGE_PHOTO_FILE_NAMES.damage);
  if (!photo.ok) return photo;
  const sent = await sendDamageReport(
    database(),
    fileStorage(),
    account,
    text(form, "reportId"),
    {
      floor: text(form, "floor"),
      placeKind: text(form, "placeKind"),
      room: text(form, "room"),
      area: text(form, "area"),
      asset: text(form, "asset"),
      otherAsset: text(form, "otherAsset"),
      level: text(form, "level"),
      note: text(form, "note"),
      receiver: text(form, "receiver"),
    },
    photo.value,
    new Date(),
  );
  if (sent.ok) revalidatePath(DAMAGE_ADDRESS);
  return sent;
}

/** "Kirim foto perbaikan": closes an open report of the sender's own dorm. */
export async function sendDamageRepairAction(
  form: FormData,
): Promise<Parsed<string>> {
  const account = await damageRepairer();
  const photo = await sentCameraPhoto(form, DAMAGE_PHOTO_FILE_NAMES.repair);
  if (!photo.ok) return photo;
  const sent = await sendDamageRepair(
    database(),
    fileStorage(),
    account,
    text(form, "reportId"),
    text(form, "photoId"),
    photo.value,
    new Date(),
  );
  if (sent.ok) revalidatePath(DAMAGE_ADDRESS);
  return sent;
}

/** "Ya, batalkan": takes an open report that was a mistake off the list. */
export async function cancelDamageReportAction(
  reportId: string,
): Promise<Parsed<string>> {
  const account = await damageViewer();
  const done = await cancelDamageReport(
    database(),
    account,
    reportId,
    new Date(),
  );
  if (done.ok) revalidatePath(DAMAGE_ADDRESS);
  return done;
}
