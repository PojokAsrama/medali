"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import type { Action } from "@/auth/roles";
import { database } from "@/db/database";
import { fileStorage } from "@/files/file-storage";
import type { Parsed } from "@/parsed";
import { text } from "@/ui/form-data";
import { DAMAGE_ADDRESS, DAMAGE_PHOTO_FILE_NAMES } from "./damage-words";
import { sendDamageReport } from "./send-damage-report";
import { sentCameraPhoto } from "./sent-camera-photo";

async function allowed(action: Action): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, action)) forbidden();
  return account;
}

/**
 * "Kirim laporan" on the camera of a damage. Whose report it is comes
 * from the account, and its time from the server's clock, never a field.
 */
export async function sendDamageReportAction(
  form: FormData,
): Promise<Parsed<string>> {
  const account = await allowed("report_dorm_damage");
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
