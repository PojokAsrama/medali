"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { isDay } from "@/db/is-day";
import { isUuid } from "@/db/is-uuid";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { ACTIVITIES_ADDRESS } from "./activities-address";
import {
  appointGuard,
  type GuardPerson,
  mayPickTomorrow,
  pickTomorrowGuard,
  searchGuardCandidates,
  standInGuard,
} from "./dorm-guards";

const NOT_UNDERSTOOD = "Permintaan tidak dikenali. Muat ulang.";

/**
 * The signed-in account when its role may appoint the Jaga. Any other is
 * refused before anything of what it sent is read.
 */
async function appointer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "appoint_dorm_guard")) forbidden();
  return account;
}

/** The same for what a resident does about the Jaga. */
async function stander(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "stand_dorm_guard")) forbidden();
  return account;
}

/** "Tunjuk" on the card "Jaga asrama". Who appointed is the signed-in account. */
export async function appointGuardAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await appointer();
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
  await appointer();
  const asked = typeof day === "string" && isDay(day) ? day : campusDay();
  return searchGuardCandidates(database(), query, asked);
}

/** "Gantikan jaga". Who stands in is the signed-in account. */
export async function standInGuardAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await stander();
  const day = text(form, "day");
  if (!isDay(day)) return { error: NOT_UNDERSTOOD, done: null };
  const saved = await standInGuard(database(), actor, day);
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: "Anda sekarang Jaga asrama." };
}

/** "Tunjuk" of the Jaga of today, always for tomorrow. */
export async function pickTomorrowGuardAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await stander();
  const studentId = text(form, "studentId");
  if (!isUuid(studentId)) return { error: NOT_UNDERSTOOD, done: null };
  const saved = await pickTomorrowGuard(database(), actor, studentId);
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: "Jaga besok ditunjuk." };
}

/**
 * The residents offered to the Jaga of today for tomorrow. Refused for
 * anyone else; the date sent is not used.
 */
export async function searchTomorrowGuardAction(
  _day: unknown,
  query: unknown,
): Promise<GuardPerson[]> {
  const actor = await stander();
  const allowed = await mayPickTomorrow(database(), actor);
  if (!allowed.ok) forbidden();
  return searchGuardCandidates(database(), query, allowed.value);
}
