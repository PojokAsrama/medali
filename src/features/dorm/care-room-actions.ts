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
import { roomAddedMessage, roomRemovedMessage } from "./care-room-words";
import { DORM_HEALTH_ADDRESS } from "./dorm-health-address";
import { addCareRoom, removeCareRoom } from "./keep-care-rooms";

/**
 * The signed-in account when it may keep the list of rooms. Any other is
 * refused before anything of what it sent is read.
 */
async function roomKeeper(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_dorm_care_rooms")) forbidden();
  return account;
}

/** "Tambah ruang". Who added it is the signed-in account, never a field. */
export async function addCareRoomAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await roomKeeper();
  const sent = { name: text(form, "name"), kind: text(form, "kind") };
  const added = await addCareRoom(database(), actor, sent);
  if (!added.ok) return { error: added.error, done: null };
  revalidatePath(DORM_HEALTH_ADDRESS);
  return { error: null, done: roomAddedMessage(added.value.name) };
}

/** "Hapus" confirmed on a room. */
export async function removeCareRoomAction(roomId: string): Promise<FormState> {
  const actor = await roomKeeper();
  const removed = await removeCareRoom(
    database(),
    actor,
    String(roomId),
    campusDay(),
  );
  if (!removed.ok) return { error: removed.error, done: null };
  revalidatePath(DORM_HEALTH_ADDRESS);
  return { error: null, done: roomRemovedMessage(removed.value.name) };
}
