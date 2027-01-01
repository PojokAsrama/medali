"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { text, texts } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { dayWords } from "./activity-words";
import { KAPING_ADDRESS } from "./kaping-address";
import { saveKapingTeams, setDayTeam } from "./kaping-store";

/** The signed-in account when its role may set the schedule; any other is refused. */
async function scheduler(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_kaping_schedule")) forbidden();
  return account;
}

/** "Simpan tim". The screen is read again also when it was refused: it is often out of date. */
export async function saveKapingTeamsAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await scheduler();
  const saved = await saveKapingTeams(database(), actor, {
    startsOn: text(form, "startsOn"),
    rows: texts(form, "studentId").map((studentId) => ({
      studentId,
      seen: text(form, `seen ${studentId}`),
      group: text(form, `group ${studentId}`),
      weekdays: texts(form, `weekday ${studentId}`),
      move: text(form, `move ${studentId}`) !== "",
    })),
  });
  revalidatePath(KAPING_ADDRESS);
  if (!saved.ok) return { error: saved.error, done: null };
  const { count, startsOn } = saved.value;
  return {
    error: null,
    done: `Tim ${count} Kaping disimpan, mulai ${dayWords(startsOn)}.`,
  };
}

/** "Ganti tim" of one day. */
export async function setDayTeamAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await scheduler();
  const saved = await setDayTeam(database(), actor, {
    day: text(form, "day"),
    seen: text(form, "seen"),
    team: text(form, "team"),
  });
  revalidatePath(KAPING_ADDRESS);
  if (!saved.ok) return { error: saved.error, done: null };
  return { error: null, done: "Tim tanggal ini disimpan." };
}
