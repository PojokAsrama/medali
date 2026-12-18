"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import type { CaseStatus } from "./case-ids";
import { type CaseOutcome, changeCase } from "./change-case";
import { COUNSELLING_ADDRESS } from "./schedule-address";

/**
 * The signed-in account when it may close and reopen a counselling. Any
 * other is refused before anything of what it sent is read.
 */
async function closer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "close_counselling")) forbidden();
  return account;
}

/**
 * Konseling is drawn again also after a refusal, as the status or the
 * schedule may have changed since the list was shown.
 */
async function change(
  studentId: string,
  status: CaseStatus,
): Promise<CaseOutcome> {
  const actor = await closer();
  const outcome = await changeCase(database(), actor, studentId, status);
  revalidatePath(COUNSELLING_ADDRESS);
  return outcome;
}

/** "Tutup sesi" of a row of "Daftar mahasiswa", once confirmed. */
export async function closeCaseAction(studentId: string): Promise<CaseOutcome> {
  return change(studentId, "closed");
}

/** "Buka kembali" of a Closed row of "Daftar mahasiswa", once confirmed. */
export async function reopenCaseAction(
  studentId: string,
): Promise<CaseOutcome> {
  return change(studentId, "open");
}
