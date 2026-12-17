"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import type { FormState } from "@/ui/form-message";
import { removedWords } from "./removal-words";
import { removeViolation, type SentRemoval } from "./remove-violation";

/**
 * The signed-in account when it may remove violations: every BAM role
 * that records them, and BAM - KI and BAM - Kabid Sisfo for longer. Any
 * other is refused before anything it sent is read.
 */
async function remover(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "remove_dorm_violations")) forbidden();
  return account;
}

/**
 * "Hapus (salah input)" on an announced violation, once confirmed. Who
 * removed it is the signed-in account, never a field. Every page is read
 * again whatever the answer: a refusal often means the row is out of
 * date.
 */
export async function removeViolationAction(
  sent: SentRemoval,
): Promise<FormState> {
  const actor = await remover();
  const removed = await removeViolation(
    database(),
    actor,
    { violationId: sent.violationId, reason: sent.reason },
    new Date(),
  );
  revalidatePath("/", "layout");
  if (!removed.ok) return { error: removed.error, done: null };
  return { error: null, done: removedWords(removed.value) };
}
