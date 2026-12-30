"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { type CaseOutcome, changeCase } from "./change-case";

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
 * Every page is drawn again, so the number beside Konseling in the menu
 * follows, also after a refusal, as the status or the schedule may have
 * changed since the list was shown.
 */
function drawnAgain(outcome: CaseOutcome): CaseOutcome {
  revalidatePath("/", "layout");
  return outcome;
}

/** "Tutup sesi" of a row of "Daftar mahasiswa", once confirmed. */
export async function closeCaseAction(studentId: string): Promise<CaseOutcome> {
  const actor = await closer();
  return drawnAgain(await changeCase(database(), actor, studentId, "closed"));
}

/** "Buka kembali" of a Closed row of "Daftar mahasiswa", once confirmed. */
export async function reopenCaseAction(
  studentId: string,
): Promise<CaseOutcome> {
  const actor = await closer();
  return drawnAgain(await changeCase(database(), actor, studentId, "open"));
}
