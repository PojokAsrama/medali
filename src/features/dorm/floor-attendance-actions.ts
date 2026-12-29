"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { text, texts } from "@/ui/form-data";
import { ACTIVITIES_ADDRESS } from "./activities-address";
import type { FloorFormState } from "./floor-attendance-form-state";
import { parseFloorAttendance } from "./floor-attendance-input";
import { FLOOR_CHANGED } from "./floor-attendance-messages";
import { saveAllMealFloors, savedFloorsWords } from "./meal-save-all";
import { saveFloorAttendance } from "./save-floor-attendance";

/**
 * The signed-in account when its role may fill floor attendance. Any
 * other is refused before anything of what it sent is read; whether it
 * commands the floor is decided by the save.
 */
async function commander(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "fill_switched_floor_attendance"))
    forbidden();
  return account;
}

/** The signed-in account when its role may fill any floor; any other is refused. */
async function anyFloorFiller(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "fill_any_floor")) forbidden();
  return account;
}

/**
 * The signed-in account when its role may fill the worship attendance;
 * any other is refused.
 */
async function worshipFiller(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "fill_worship_attendance")) forbidden();
  return account;
}

/** The signed-in account when its role may fill the meals; any other is refused. */
async function mealFiller(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "fill_meal_attendance")) forbidden();
  return account;
}

/**
 * The signed-in account when it may be a Konsumsi officer; whether it is on
 * duty is decided by the save.
 */
async function mealOfficer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "fill_meal_duty")) forbidden();
  return account;
}

/**
 * The signed-in account when it may be a Kerohanian officer; whether it
 * is on duty is decided by the save.
 */
async function officer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "fill_worship_duty")) forbidden();
  return account;
}

/**
 * "Simpan" of "Presensi lantai". Who saved is the signed-in account,
 * never a field. A save refused because someone else saved first reads
 * the tab anew, so a reload shows their save.
 */
export async function saveFloorAttendanceAction(
  before: FloorFormState,
  form: FormData,
): Promise<FloorFormState> {
  const actor = await commander();
  return saveAs(actor, before, form);
}

/** "Simpan" of a floor in "Penghitungan kehadiran", for staff who may fill any floor. */
export async function saveAnyFloorAttendanceAction(
  before: FloorFormState,
  form: FormData,
): Promise<FloorFormState> {
  const actor = await anyFloorFiller();
  return saveAs(actor, before, form);
}

/** "Simpan" of a floor at a worship activity in "Penghitungan kehadiran". */
export async function saveWorshipAttendanceAction(
  before: FloorFormState,
  form: FormData,
): Promise<FloorFormState> {
  const actor = await worshipFiller();
  return saveAs(actor, before, form);
}

/** "Simpan" of a floor at a worship activity, by the officer on duty. */
export async function saveDutyAttendanceAction(
  before: FloorFormState,
  form: FormData,
): Promise<FloorFormState> {
  const actor = await officer();
  return saveAs(actor, before, form);
}

/** "Simpan" of a floor at a meal in "Penghitungan kehadiran". */
export async function saveMealAttendanceAction(
  before: FloorFormState,
  form: FormData,
): Promise<FloorFormState> {
  const actor = await mealFiller();
  return saveAs(actor, before, form);
}

/** "Simpan" and "Simpan semua lantai" of a meal, by the officer on duty. */
export async function saveMealDutyAttendanceAction(
  before: FloorFormState,
  form: FormData,
): Promise<FloorFormState> {
  const actor = await mealOfficer();
  if (text(form, "semua") !== "1") return saveAs(actor, before, form);
  const parsed = parsedFloor(form);
  if (!parsed.ok) return { ...before, error: parsed.error, done: null };
  const others = texts(form, "unsaved").map(Number);
  const saved = await saveAllMealFloors(
    database(),
    actor,
    parsed.value,
    others,
  );
  revalidatePath(ACTIVITIES_ADDRESS);
  return {
    ...savedFloorsWords(saved),
    version: saved.version ?? before.version,
  };
}

function parsedFloor(form: FormData) {
  return parseFloorAttendance({
    activityId: text(form, "activityId"),
    day: text(form, "day"),
    dorm: text(form, "dorm"),
    floor: text(form, "floor"),
    version: text(form, "version"),
    presentIds: texts(form, "present"),
    lateIds: texts(form, "late"),
    menstruationIds: texts(form, "menstruation"),
    ghuslIds: texts(form, "ghusl"),
    excusedIds: texts(form, "excused"),
  });
}

async function saveAs(
  actor: Account,
  before: FloorFormState,
  form: FormData,
): Promise<FloorFormState> {
  const parsed = parsedFloor(form);
  if (!parsed.ok) return { ...before, error: parsed.error, done: null };

  const saved = await saveFloorAttendance(database(), actor, parsed.value);
  if (!saved.ok) {
    if (saved.error === FLOOR_CHANGED.error) revalidatePath(ACTIVITIES_ADDRESS);
    return { ...before, error: saved.error, done: null };
  }
  revalidatePath(ACTIVITIES_ADDRESS);
  return {
    error: null,
    done: "Presensi lantai disimpan.",
    version: saved.value,
  };
}
