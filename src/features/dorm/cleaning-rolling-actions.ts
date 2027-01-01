"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { CLEANING_ADDRESS } from "./cleaning-address";
import { setRolling } from "./cleaning-rolling-store";

async function rollingSetter(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_dorm_cleaning")) forbidden();
  return account;
}

/** "Simpan perpindahan" of one dorm. */
export async function setRollingAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const account = await rollingSetter();
  const saved = await setRolling(database(), account, {
    dorm: text(form, "dorm"),
    moves: text(form, "moves"),
    way: text(form, "way"),
    jump: text(form, "jump"),
  });
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(CLEANING_ADDRESS);
  return { error: null, done: saved.value };
}
