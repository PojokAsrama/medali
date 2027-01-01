"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { text, texts } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { scheduleCleaningProposals } from "./schedule-cleaning-proposals";
import { scheduleViolationProposals } from "./schedule-violation-proposals";
import { VIOLATIONS_ADDRESS } from "./violation-address";
import { scheduledWords } from "./violation-words";

/**
 * The signed-in account when it may schedule proposed violations. Any
 * other is refused before anything of what it sent is read.
 */
async function scheduler(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "schedule_dorm_violation_proposals"))
    forbidden();
  return account;
}

/** What "Jadwalkan" sends, and what it answers once it was scheduled or refused. */
async function scheduleWith(
  schedule: typeof scheduleViolationProposals,
  actor: Account,
  form: FormData,
): Promise<FormState> {
  const scheduled = await schedule(database(), actor, text(form, "id"), {
    picks: texts(form, "proposal"),
    punishment: text(form, "punishment"),
    otherPunishment: text(form, "otherPunishment"),
  });
  revalidatePath(VIOLATIONS_ADDRESS);
  if (!scheduled.ok) return { error: scheduled.error, done: null };
  const { count, announcedAt } = scheduled.value;
  return { error: null, done: scheduledWords(count, announcedAt) };
}

/**
 * "Jadwalkan" of "Usulan otomatis". Who scheduled is the signed-in
 * account, never a field. Pelanggaran is read again whatever the answer:
 * a refusal often means the list is out of date.
 */
export async function scheduleViolationProposalsAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await scheduler();
  return scheduleWith(scheduleViolationProposals, actor, form);
}

/** "Jadwalkan" of "Usulan pembersihan", with the same rules. */
export async function scheduleCleaningProposalsAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await scheduler();
  return scheduleWith(scheduleCleaningProposals, actor, form);
}
