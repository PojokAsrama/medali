"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import type { Parsed } from "@/parsed";
import { sendEvaluation } from "./send-evaluation";

const OWN_PROFILE_ADDRESS = "/saya";

/**
 * The signed-in account when it may evaluate its own sessions. Any other
 * is refused before anything of what it sent is read, and gets nothing
 * back.
 */
async function evaluatingStudent(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "evaluate_own_counselling")) forbidden();
  return account;
}

/**
 * "Kirim evaluasi". Profil saya is drawn again after a kept evaluation,
 * so the next session waiting, if any, shows.
 */
export async function sendEvaluationAction(
  sent: unknown,
): Promise<Parsed<{ sentAt: Date }>> {
  const actor = await evaluatingStudent();
  const outcome = await sendEvaluation(database(), actor, sent);
  if (outcome.ok) revalidatePath(OWN_PROFILE_ADDRESS);
  return outcome;
}
