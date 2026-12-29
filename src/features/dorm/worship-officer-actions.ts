"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { may, officerGroupsOf } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { isDay } from "@/db/is-day";
import { isUuid } from "@/db/is-uuid";
import { WORSHIP_GROUPS } from "@/dorms/worship-groups";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { ACTIVITIES_ADDRESS } from "./activities-address";
import { type Officer, searchGroupResidents } from "./worship-officer-view";
import {
  addWorshipDuty,
  addWorshipStaff,
  copyWorshipDuties,
  removeWorshipDuty,
  removeWorshipStaff,
} from "./worship-officers";

const NOT_UNDERSTOOD = "Permintaan tidak dikenali. Muat ulang.";

/**
 * The signed-in account when its role may manage officers. Any other is
 * refused before anything of what it sent is read; which groups it manages
 * is decided by each change.
 */
async function manager(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_worship_officers")) forbidden();
  return account;
}

function change(actor: Account, form: FormData) {
  const group = WORSHIP_GROUPS.find((each) => each === text(form, "group"));
  const studentId = text(form, "studentId");
  const day = text(form, "day");
  if (group === undefined) return null;
  const db = database();
  const op = text(form, "op");
  if (op === "copy") {
    return isDay(day) ? copyWorshipDuties(db, actor, { group, day }) : null;
  }
  if (!isUuid(studentId)) return null;
  const officer = { group, studentId };
  if (op === "add_staff") return addWorshipStaff(db, actor, officer);
  if (op === "remove_staff") return removeWorshipStaff(db, actor, officer);
  if (!isDay(day)) return null;
  if (op === "add_duty") {
    return addWorshipDuty(db, actor, { ...officer, day });
  }
  if (op === "remove_duty") {
    return removeWorshipDuty(db, actor, { ...officer, day });
  }
  return null;
}

/** Every button of "Petugas Kerohanian". Who changed is the signed-in account. */
export async function changeOfficerAction(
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

/** The residents "Tambah staf" offers, for a group the account manages. */
export async function searchGroupResidentsAction(
  group: unknown,
  query: unknown,
): Promise<Officer[]> {
  const actor = await manager();
  const managed = officerGroupsOf(actor.roles).find((each) => each === group);
  if (managed === undefined) return [];
  return searchGroupResidents(database(), managed, query, campusDay());
}
