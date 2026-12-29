"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { type DutyOutcome, type DutySent, saveDuty } from "./save-duty";
import { SETTINGS_ADDRESS } from "./schedule-address";

/**
 * The signed-in account when it may set the days on duty. Any other is
 * refused before anything of what it sent is read.
 */
async function setter(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "set_counsellor_duty")) forbidden();
  return account;
}

/**
 * "Simpan" of a Konselor on "Konselor yang bertugas". The list is drawn
 * again also after a refusal, as a colleague may have saved since it was
 * shown.
 */
export async function saveDutyAction(sent: DutySent): Promise<DutyOutcome> {
  const actor = await setter();
  const outcome = await saveDuty(database(), actor, sent);
  revalidatePath(SETTINGS_ADDRESS);
  return outcome;
}
