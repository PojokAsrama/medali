"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { removedCookieOptions } from "@/auth/sign-in-cookies";
import { database } from "@/db/database";
import { currentDorm } from "@/features/dorm/current-dorm";
import { currentStage } from "@/settings";
import type { FormState } from "@/ui/form-message";
import { isNotificationKind } from "./kind-ids";
import { parsePhoneAddress } from "./phone-address";
import { phoneCookieName, phoneCookieOptions } from "./phone-cookie";
import {
  findOwnPhone,
  newPhoneToken,
  setKind,
  turnOffPhone,
  turnOnPhone,
} from "./phones";
import { sendSample } from "./send-sample";

const PROFILE = "/saya";

/** The signed-in account when it may get notifications. */
async function receiver(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "receive_own_notifications")) forbidden();
  return account;
}

async function phoneToken(): Promise<string | undefined> {
  return (await cookies()).get(phoneCookieName(currentStage()))?.value;
}

/** "Nyalakan": this phone gets the notifications of the account. */
export async function turnOnAction(sent: unknown): Promise<FormState> {
  const account = await receiver();
  if ((await currentDorm(account.studentId)) === null) forbidden();
  const phone = parsePhoneAddress(sent);
  if (!phone.ok) return { error: phone.error, done: null };
  const token = newPhoneToken();
  const tokens = { token, oldToken: await phoneToken() };
  await turnOnPhone(database(), account.id, phone.value, tokens, new Date());
  const stage = currentStage();
  (await cookies()).set(
    phoneCookieName(stage),
    token,
    phoneCookieOptions(stage),
  );
  const answer = await sendSample(
    database(),
    account,
    await findOwnPhone(database(), account.id, token),
  );
  revalidatePath(PROFILE);
  return answer;
}

/** "Matikan": this phone gets no notifications any more. */
export async function turnOffAction(): Promise<FormState> {
  await receiver();
  const token = await phoneToken();
  if (token !== undefined) {
    await turnOffPhone(database(), token);
    const stage = currentStage();
    (await cookies()).set(
      phoneCookieName(stage),
      "",
      removedCookieOptions(stage),
    );
  }
  revalidatePath(PROFILE);
  return { error: null, done: "Notifikasi di HP ini sudah dimatikan." };
}

/** "Kirim contoh": one notification to this phone now. */
export async function sendSampleAction(): Promise<FormState> {
  const account = await receiver();
  const phone = await findOwnPhone(database(), account.id, await phoneToken());
  const answer = await sendSample(database(), account, phone);
  revalidatePath(PROFILE);
  return answer;
}

/** The tick of one kind, for all phones of the account. */
export async function setKindAction(
  kind: unknown,
  isOn: unknown,
): Promise<FormState> {
  const account = await receiver();
  if (!isNotificationKind(kind) || typeof isOn !== "boolean") {
    return { error: "Pilihan tidak dikenali. Muat ulang halaman.", done: null };
  }
  await setKind(database(), account.id, kind, isOn);
  revalidatePath(PROFILE);
  return { error: null, done: "Pilihan disimpan." };
}
