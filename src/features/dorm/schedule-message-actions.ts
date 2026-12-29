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
import {
  cancelScheduleMessage,
  sendScheduleMessage,
} from "./send-schedule-message";

/**
 * The signed-in account when it may send a schedule message. Any other is
 * refused before anything of what it sent is read.
 */
async function sender(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_dorm_activities")) forbidden();
  return account;
}

function stateOf(answer: Parsed<string>): FormState {
  if (!answer.ok) return { error: answer.error, done: null };
  revalidatePath("/", "layout");
  return { error: null, done: answer.value };
}

/** "Kirim" of "Tempel jarkom". */
export async function sendScheduleMessageAction(
  form: FormData,
): Promise<FormState> {
  const actor = await sender();
  const cancelledIds = form.getAll("cancelled").map(String);
  return stateOf(
    await sendScheduleMessage(
      database(),
      actor,
      text(form, "message"),
      cancelledIds,
    ),
  );
}

/** "Batalkan" on a sent message. */
export async function cancelScheduleMessageAction(
  day: string,
): Promise<FormState> {
  const actor = await sender();
  return stateOf(await cancelScheduleMessage(database(), actor, day));
}
