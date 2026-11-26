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
import { chooseCommanderRoom } from "./choose-commander-room";
import { parseCommanderChoice } from "./commander-input";

/**
 * The signed-in account when its role may change commander rooms. Any
 * other is refused before anything of what it sent is read.
 */
async function changer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "change_floor_commanders")) forbidden();
  return account;
}

/**
 * "Simpan" of "Ganti" on "Komandan lantai". Who chose is the signed-in
 * account, never a field.
 */
export async function chooseCommanderRoomAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const account = await changer();
  const parsed = parseCommanderChoice({
    dorm: text(form, "dorm"),
    floor: text(form, "floor"),
    day: text(form, "day"),
    room: text(form, "room"),
  });
  if (!parsed.ok) return { error: parsed.error, done: null };

  const saved = await chooseCommanderRoom(database(), account, parsed.value);
  if (!saved.ok) return { error: saved.error, done: null };
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: "Kamar komandan lantai diganti." };
}
