import { cookies } from "next/headers";
import { cache } from "react";
import { moveStudentsOn } from "@/academic-periods/move-students-on";
import { database } from "@/db/database";
import { makeDailyCleaningDuties } from "@/features/dorm/daily-cleaning";
import { carryOutDueReplacements } from "@/mentoring/due-replacements";
import { currentStage } from "@/settings";
import { accountSwitcherOn } from "./account-switcher";
import {
  type Account,
  findActiveAccount,
  firstAccountWithRole,
} from "./accounts";
import { sessionCookieName } from "./session-token";
import { sessionAccount } from "./sessions";
import { type SignedIn, whoIsSignedIn } from "./who-is-signed-in";

export const ACCOUNT_COOKIE = "medali-account";

/**
 * Makes the cleaning duties of today. Should that fail, the person still
 * gets in, and the next request tries again.
 */
async function makeDutiesOfToday(): Promise<void> {
  try {
    await makeDailyCleaningDuties(database());
  } catch (error) {
    console.error("The cleaning duties of today were not made.", error);
  }
}

/**
 * Who is using the app: see `whoIsSignedIn`, which decides. This only
 * gathers what it decides from. A Google session ends when the person
 * signs out, stays away for 8 hours, or the account is removed.
 */
export const currentSignIn = cache(async (): Promise<SignedIn | null> => {
  // Read before anything else, so that every page asking for the account
  // is built per request and never frozen at build time.
  const jar = await cookies();
  const stage = currentStage();
  const token = jar.get(sessionCookieName(stage))?.value;
  const picked = jar.get(ACCOUNT_COOKIE)?.value;

  const own = token
    ? await sessionAccount(database(), token, new Date())
    : null;
  // The accounts of "Ganti peran" are read only where they can count, to
  // spare the database. Whether they count is still decided below.
  const switcherCounts = !own && accountSwitcherOn(stage);
  const pickedAccount =
    switcherCounts && picked
      ? await findActiveAccount(database(), picked)
      : null;
  const defaultAccount =
    switcherCounts && !pickedAccount
      ? await firstAccountWithRole(database(), "head_of_unit")
      : null;
  const signedIn = whoIsSignedIn({
    stage,
    sessionAccount: own,
    pickedAccount,
    defaultAccount,
  });
  // Every screen and every action asks here first, so a replacement whose
  // start date has come gives its group the new mentor, and the students
  // move on in a period that has begun, before anything is shown or saved.
  // The cleaning duties of the day come after the students, whose Tahapan
  // decides who lives in the dorm.
  if (signedIn) {
    await Promise.all([
      carryOutDueReplacements(database()),
      moveStudentsOn(database()),
    ]);
    await makeDutiesOfToday();
  }
  return signedIn;
});

export const currentAccount = cache(async (): Promise<Account | null> => {
  const signedIn = await currentSignIn();
  return signedIn?.account ?? null;
});
