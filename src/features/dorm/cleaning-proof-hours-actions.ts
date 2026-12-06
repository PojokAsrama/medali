"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { CLEANING_ADDRESS } from "./cleaning-address";
import { setProofHours } from "./cleaning-proof-hours-store";

async function hoursSetter(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_cleaning_proof_hours"))
    forbidden();
  return account;
}

/** "Simpan jam" of "Jam kirim bukti" of one dorm: from the next campus day on. */
export async function setProofHoursAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const account = await hoursSetter();
  const saved = await setProofHours(
    database(),
    account,
    {
      dorm: text(form, "dorm"),
      opensAt: text(form, "opensAt"),
      onTimeUntil: text(form, "onTimeUntil"),
      closesAt: text(form, "closesAt"),
    },
    campusDay(),
  );
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(CLEANING_ADDRESS);
  return { error: null, done: saved.value };
}
