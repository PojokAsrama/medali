"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import type { Parsed } from "@/parsed";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { CLEANING_ADDRESS } from "./cleaning-address";
import { setCleaningBreak } from "./cleaning-break-set";
import { endCleaningBreak } from "./cleaning-breaks";
import { makeDailyCleaningDuties } from "./daily-cleaning";

async function breakSetter(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_dorm_cleaning")) forbidden();
  return account;
}

function answer(changed: Parsed<string>): FormState {
  if (!changed.ok) return { error: changed.error, done: null };
  revalidatePath(CLEANING_ADDRESS);
  return { error: null, done: changed.value };
}

/** "Liburkan": turns cleaning off in a dorm for some days. */
export async function setCleaningBreakAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const account = await breakSetter();
  const saved = await setCleaningBreak(database(), account, {
    dorm: text(form, "dorm"),
    startsOn: text(form, "startsOn"),
    endsOn: text(form, "endsOn"),
    reason: text(form, "reason"),
  });
  return answer(saved);
}

/** "Akhiri libur": the duties of today are made at once when it had none. */
export async function endCleaningBreakAction(
  breakId: string,
): Promise<FormState> {
  const account = await breakSetter();
  // Called from a button, so what arrives is not known to be text.
  const sent: unknown = breakId;
  const ended = await endCleaningBreak(
    database(),
    account,
    typeof sent === "string" ? sent : "",
  );
  if (ended.ok) await makeDailyCleaningDuties(database());
  return answer(ended);
}
