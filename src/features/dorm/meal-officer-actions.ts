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
import { searchMealResidents } from "./meal-officer-view";
import {
  addMealDuty,
  addMealStaff,
  copyMealDuties,
  removeMealDuty,
  removeMealStaff,
} from "./meal-officers";
import type { Officer } from "./worship-officer-view";

const NOT_UNDERSTOOD = "Permintaan tidak dikenali. Muat ulang.";

/** The signed-in account when its role may manage them; any other is refused. */
async function manager(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_meal_officers")) forbidden();
  return account;
}

function change(actor: Account, form: FormData) {
  const studentId = text(form, "studentId");
  const day = text(form, "day");
  const db = database();
  const op = text(form, "op");
  if (op === "copy") {
    return isDay(day) ? copyMealDuties(db, actor, day) : null;
  }
  if (!isUuid(studentId)) return null;
  if (op === "add_staff") return addMealStaff(db, actor, studentId);
  if (op === "remove_staff") return removeMealStaff(db, actor, studentId);
  if (!isDay(day)) return null;
  if (op === "add_duty") return addMealDuty(db, actor, { studentId, day });
  if (op === "remove_duty") {
    return removeMealDuty(db, actor, { studentId, day });
  }
  return null;
}

/** Every button of "Petugas Konsumsi". Who changed is the signed-in account. */
export async function changeMealOfficerAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await manager();
  const saved = await change(actor, form);
  if (saved === null) return { error: NOT_UNDERSTOOD, done: null };
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: "Disimpan." };
}

/** The residents "Tambah staf" offers. */
export async function searchMealResidentsAction(
  query: unknown,
): Promise<Officer[]> {
  await manager();
  return searchMealResidents(database(), query, campusDay());
}
