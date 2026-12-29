"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import type { Action } from "@/auth/roles";
import { database } from "@/db/database";
import { isDay } from "@/db/is-day";
import { isUuid } from "@/db/is-uuid";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { ACTIVITIES_ADDRESS } from "./activities-address";
import {
  appointGuard,
  type GuardPerson,
  searchGuardCandidates,
  standInGuard,
} from "./dorm-guards";

const NOT_UNDERSTOOD = "Permintaan tidak dikenali. Muat ulang.";

/**
 * The signed-in account when its role allows the action. Any other is
 * refused before anything of what it sent is read.
 */
async function allowed(action: Action): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, action)) forbidden();
  return account;
}

/** "Tunjuk" on the card "Jaga asrama". Who appointed is the signed-in account. */
export async function appointGuardAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await allowed("appoint_dorm_guard");
  const day = text(form, "day");
  const studentId = text(form, "studentId");
  if (!isDay(day) || !isUuid(studentId)) {
    return { error: NOT_UNDERSTOOD, done: null };
  }
  const saved = await appointGuard(database(), actor, { day, studentId });
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: "Jaga asrama ditunjuk." };
}

/** The residents "Tunjuk" offers. */
export async function searchGuardCandidatesAction(
  day: unknown,
  query: unknown,
): Promise<GuardPerson[]> {
  await allowed("appoint_dorm_guard");
  const asked = typeof day === "string" && isDay(day) ? day : campusDay();
  return searchGuardCandidates(database(), query, asked);
}

/** "Gantikan jaga". Who stands in is the signed-in account. */
export async function standInGuardAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await allowed("stand_dorm_guard");
  const day = text(form, "day");
  if (!isDay(day)) return { error: NOT_UNDERSTOOD, done: null };
  const saved = await standInGuard(database(), actor, day);
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: "Anda sekarang Jaga asrama." };
}
