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
import { CLEANING_ADDRESS } from "./cleaning-address";
import { PROOF_DUTY_NOT_FOUND } from "./cleaning-messages";
import { CLEANING_PHOTO_FILE_NAMES } from "./cleaning-photo";
import { sendCleaningPhoto } from "./send-cleaning-photo";
import { sentCameraPhoto } from "./sent-camera-photo";

/** Whether their floor is switched on is asked where the photo is kept. */
async function proofSender(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "send_switched_cleaning_proof"))
    forbidden();
  return account;
}

/**
 * "Kirim" on the camera of "Foto sebelum" or "Foto sesudah". Whose
 * room it is comes from the account, and the time of the photo from the
 * server's clock, never a field.
 */
export async function sendCleaningPhotoAction(
  form: FormData,
): Promise<Parsed<string>> {
  const account = await proofSender();
  const side = text(form, "side");
  if (side !== "before" && side !== "after") return PROOF_DUTY_NOT_FOUND;
  const photo = await sentCameraPhoto(form, CLEANING_PHOTO_FILE_NAMES[side]);
  if (!photo.ok) return photo;
  const ticked = form
    .getAll("ticked")
    .filter((sent): sent is string => typeof sent === "string");
  const sent = await sendCleaningPhoto(
    database(),
    fileStorage(),
    account,
    {
      dutyId: text(form, "dutyId"),
      photoId: text(form, "photoId"),
      side,
      ticked,
    },
    photo.value,
    new Date(),
  );
  if (sent.ok) revalidatePath(CLEANING_ADDRESS);
  return sent;
}
