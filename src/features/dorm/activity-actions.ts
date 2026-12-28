"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { fileStorage } from "@/files/file-storage";
import { text, texts } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { ACTIVITIES_ADDRESS } from "./activities-address";
import type { SentActivity } from "./activity-input";
import { isOutdatedList } from "./activity-messages";
import { erasedWords, savedWords } from "./activity-words";
import { addActivity } from "./add-activity";
import { changeActivity } from "./change-activity";
import { eraseActivity } from "./erase-activity";
import { markDayOff } from "./mark-day-off";
import { removeActivity, restoreActivity } from "./remove-activity";

/** The account asking, refused unless it may add and change activities. */
async function activityEditor(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "edit_dorm_activities")) forbidden();
  return account;
}

/** The account asking, refused unless it may mark days off and remove. */
async function activityManager(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_dorm_activities")) forbidden();
  return account;
}

/** The account asking, refused unless it may remove with the history. */
async function activityEraser(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "erase_dorm_activities")) forbidden();
  return account;
}

function sentActivity(form: FormData): SentActivity {
  return {
    name: text(form, "name"),
    category: text(form, "category"),
    location: text(form, "location"),
    pattern: text(form, "pattern"),
    weekdays: texts(form, "weekdays"),
    monthDay: text(form, "monthDay"),
    startsOn: text(form, "startsOn"),
    endsOn: text(form, "endsOn"),
    day: text(form, "day"),
    startTime: text(form, "startTime"),
    endTime: text(form, "endTime"),
    organiser: text(form, "organiser"),
    organiserName: text(form, "organiserName"),
    audience: text(form, "audience"),
    allReligions: text(form, "allReligions") === "on",
    religions: texts(form, "religions"),
    allStudyPrograms: text(form, "allStudyPrograms") === "on",
    studyProgramIds: texts(form, "studyProgramIds"),
    isRequired: text(form, "required") === "on",
    byFloorCommanders: text(form, "byFloorCommanders") === "on",
    allowsMenstruation: text(form, "allowsMenstruation") === "on",
    allowsGhusl: text(form, "allowsGhusl") === "on",
    lateTypeId: text(form, "lateTypeId"),
    absentTypeId: text(form, "absentTypeId"),
    daysOff: texts(form, "daysOff"),
    rundownTimes: texts(form, "rundownTime"),
    rundownActivities: texts(form, "rundownActivity"),
    otherWeekdays: texts(form, "otherWeekday"),
    otherStartTimes: texts(form, "otherStartTime"),
    otherEndTimes: texts(form, "otherEndTime"),
  };
}

/**
 * What a refused change answers. When someone else changed or removed the
 * activity first, the lists behind the form are read again, so they show
 * what is there now.
 */
function refusal(error: string): FormState {
  if (isOutdatedList(error)) revalidatePath(ACTIVITIES_ADDRESS);
  return { error, done: null };
}

export async function saveActivityAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await activityEditor();
  const sent = sentActivity(form);
  // A form with a version changes the activity it was opened for; one
  // without adds a new one under the key it made.
  const id = text(form, "id");
  const version = text(form, "version");
  const saved =
    version === ""
      ? await addActivity(database(), actor, id, sent)
      : await changeActivity(database(), actor, id, version, sent);
  if (!saved.ok) return refusal(saved.error);
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: savedWords(saved.value) };
}

export async function markDayOffAction(
  id: string,
  day: string,
): Promise<FormState> {
  const manager = await activityManager();
  const marked = await markDayOff(database(), manager, id, day);
  if (!marked.ok) return refusal(marked.error);
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: marked.value };
}

export async function removeActivityAction(id: string): Promise<FormState> {
  const manager = await activityManager();
  const removed = await removeActivity(database(), manager, id);
  if (!removed.ok) return refusal(removed.error);
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: "Kegiatan dihapus." };
}

export async function restoreActivityAction(id: string): Promise<FormState> {
  const manager = await activityManager();
  const restored = await restoreActivity(database(), manager, id);
  if (!restored.ok) return refusal(restored.error);
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: "Kegiatan dikembalikan ke jadwal." };
}

export async function eraseActivityAction(
  id: string,
  countedDays: number,
): Promise<FormState> {
  const eraser = await activityEraser();
  const erased = await eraseActivity(
    database(),
    fileStorage(),
    eraser,
    id,
    countedDays,
  );
  if (!erased.ok) return refusal(erased.error);
  revalidatePath(ACTIVITIES_ADDRESS);
  return { error: null, done: erasedWords(erased.value) };
}
