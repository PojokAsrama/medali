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
import { type SentFloor, saveFloorSectors } from "./cleaning-floor-store";
import {
  floorSaved,
  PLACE_CHANGED,
  placeAdded,
  placeRemoved,
  placeRestored,
  placesJoined,
  placesPasted,
} from "./cleaning-messages";
import { type SentPaste, savePastedPlaces } from "./cleaning-paste-store";
import { joinCleaningPlaces } from "./cleaning-place-join";
import {
  addCleaningPlace,
  changeCleaningPlace,
  removeCleaningPlace,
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
function answer<Value>(
  changed: Parsed<Value>,
  done: (value: Value) => string,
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
    roomId: text(form, "roomId"),
    startsOn: text(form, "startsOn"),
  });
  return answer(added, placeAdded);
}

export async function savePastedPlacesAction(
  sent: SentPaste,
): Promise<FormState> {
  const manager = await cleaningManager();
  const saved = await savePastedPlaces(database(), manager, {
    dorm: asText(sent?.dorm),
    floor: asText(sent?.floor),
    startsOn: asText(sent?.startsOn),
    list: asText(sent?.list),
  });
  return answer(saved, placesPasted);
}

/** "Simpan sektor" of one floor. */
export async function saveFloorSectorsAction(
  sent: SentFloor,
): Promise<FormState> {
  const manager = await cleaningManager();
  const rows = Array.isArray(sent?.rows) ? sent.rows : [];
  const saved = await saveFloorSectors(database(), manager, {
    dorm: asText(sent?.dorm),
    floor: asText(sent?.floor),
    startsOn: asText(sent?.startsOn),
    seen: asText(sent?.seen),
    rows: rows.map((row) => ({
      roomId: asText(row?.roomId),
      placeId: asText(row?.placeId),
      name: asText(row?.name),
    })),
  });
  return answer(saved, floorSaved);
}

export async function changeCleaningPlaceAction(
  placeId: string,
  form: FormData,
): Promise<FormState> {
  const manager = await cleaningManager();
  const changed = await changeCleaningPlace(database(), manager, {
    placeId: asText(placeId),
    name: text(form, "name"),
    roomId: text(form, "roomId"),
    startsOn: text(form, "startsOn"),
  });
  return answer(changed, () => PLACE_CHANGED);
}

export async function joinCleaningPlacesAction(
  placeId: string,
  otherId: string,
  name: string,
): Promise<FormState> {
  const manager = await cleaningManager();
  const joined = await joinCleaningPlaces(database(), manager, {
    placeId: asText(placeId),
    otherId: asText(otherId),
    name: asText(name),
  });
  return answer(joined, placesJoined);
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
