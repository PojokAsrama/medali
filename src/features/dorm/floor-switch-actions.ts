"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { ACTIVITIES_ADDRESS } from "./activities-address";
import { changeFloorSwitch } from "./change-floor-switch";
import { parseFloorSwitch } from "./floor-switch-input";

/**
 * The signed-in account when its role may turn floors on. Any other is
 * refused before anything of what it sent is read.
 */
async function switcher(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "open_floor_attendance")) forbidden();
  return account;
}

/** "Nyalakan" and "Matikan". Who changed is the signed-in account, never a field. */
export async function changeFloorSwitchAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const account = await switcher();
  const parsed = parseFloorSwitch({
    dorm: text(form, "dorm"),
    floor: text(form, "floor"),
    state: text(form, "state"),
    opensOn: text(form, "opensOn"),
  });
  if (!parsed.ok) return { error: parsed.error, done: null };

  const saved = await changeFloorSwitch(database(), account, parsed.value);
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: "Saklar presensi lantai disimpan." };
}
