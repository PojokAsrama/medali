"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { fileStorage } from "@/files/file-storage";
import type { Parsed } from "@/parsed";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { CLEANING_ADDRESS } from "./cleaning-address";
import { assignOwnRooms, assignPlaceDuty, cancelDuty } from "./cleaning-duties";
import {
  PLACE_RENAMED,
  placeAdded,
  placeRemoved,
  placeRestored,
} from "./cleaning-messages";
import {
  addCleaningPlace,
  removeCleaningPlace,
  renameCleaningPlace,
  restoreCleaningPlace,
} from "./cleaning-places";

/** What the browser sent, which is not trusted to be a text. */
function asText(sent: unknown): string {
  return typeof sent === "string" ? sent : "";
}

async function cleaningManager(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_dorm_cleaning")) forbidden();
  return account;
}

/** What a form or a button is told after a change: the refusal, or what was done. */
function answer(
  changed: Parsed<string>,
  done: (value: string) => string,
): FormState {
  if (!changed.ok) return { error: changed.error, done: null };
  revalidatePath(CLEANING_ADDRESS);
  return { error: null, done: done(changed.value) };
}

export async function addCleaningPlaceAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const manager = await cleaningManager();
  const added = await addCleaningPlace(database(), manager, {
    name: text(form, "name"),
    dorm: text(form, "dorm"),
  });
  return answer(added, placeAdded);
}

export async function renameCleaningPlaceAction(
  placeId: string,
  name: string,
): Promise<FormState> {
  const manager = await cleaningManager();
  const renamed = await renameCleaningPlace(database(), manager, {
    placeId: asText(placeId),
    name: asText(name),
  });
  return answer(renamed, () => PLACE_RENAMED);
}

export async function removeCleaningPlaceAction(
  placeId: string,
): Promise<FormState> {
  const manager = await cleaningManager();
  const removed = await removeCleaningPlace(
    database(),
    manager,
    asText(placeId),
  );
  return answer(removed, placeRemoved);
}

export async function restoreCleaningPlaceAction(
  placeId: string,
): Promise<FormState> {
  const manager = await cleaningManager();
  const restored = await restoreCleaningPlace(
    database(),
    manager,
    asText(placeId),
  );
  return answer(restored, placeRestored);
}

export async function assignPlaceDutyAction(
  placeId: string,
  roomId: string,
  day: string,
): Promise<FormState> {
  const manager = await cleaningManager();
  const assigned = await assignPlaceDuty(database(), manager, {
    placeId: asText(placeId),
    roomId: asText(roomId),
    day: asText(day),
  });
  return answer(assigned, (done) => done);
}

export async function assignOwnRoomsAction(
  dorm: string,
  day: string,
): Promise<FormState> {
  const manager = await cleaningManager();
  const assigned = await assignOwnRooms(database(), manager, {
    dorm: asText(dorm),
    day: asText(day),
  });
  return answer(assigned, (done) => done);
}

export async function cancelDutyAction(dutyId: string): Promise<FormState> {
  const manager = await cleaningManager();
  const cancelled = await cancelDuty(
    database(),
    manager,
    asText(dutyId),
    campusDay(),
    fileStorage(),
  );
  return answer(cancelled, (done) => done);
}
