import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { database } from "@/db/database";
import {
  openingAddress,
  openingCookieName,
} from "@/notifications/opening-address";
import { phoneCookieName } from "@/notifications/phone-cookie";
import { turnOffPhoneOfOthers } from "@/notifications/phones";
import { currentStage, readGoogleSignInSettings, type Stage } from "@/settings";
import { appOriginOf } from "./app-origin";
import { finishSignIn, type SignInSetup } from "./finish-sign-in";
import { googleOf } from "./google";
import { sessionCookieName } from "./session-token";
import { sessionAccount } from "./sessions";
import {
  attemptCookieName,
  googleCodeIn,
  isAttemptState,
  RETURN_PATH,
  readSignInAttempt,
  type SignInAttempt,
} from "./sign-in-attempt";
import { removedCookieOptions, signInCookieOptions } from "./sign-in-cookies";
import { refusalAddress } from "./sign-in-messages";

/** The attempt kept for a state. Its cookie is removed: it is used once. */
async function takeAttempt(
  state: string,
  stage: Stage,
): Promise<SignInAttempt | null> {
  if (!isAttemptState(state)) return null;
  const jar = await cookies();
  const name = attemptCookieName(state, stage);
  const kept = jar.get(name)?.value;
  if (kept !== undefined) jar.set(name, "", removedCookieOptions(stage));
  return readSignInAttempt(state, kept);
}

/**
 * Stops the notifications of this phone when they are those of someone
 * who used it before the person who signed in now, and tells whether
 * they were.
 */
async function stopOthersNotifications(
  sessionToken: string,
  stage: Stage,
): Promise<boolean> {
  const phoneToken = (await cookies()).get(phoneCookieName(stage))?.value;
  if (phoneToken === undefined) return false;
  const account = await sessionAccount(database(), sessionToken, new Date());
  if (!account) return false;
  return turnOffPhoneOfOthers(database(), phoneToken, account.id);
}

/** Where a pressed notification wanted to go before sign-in, else "/". */
async function takeOpeningAddress(stage: Stage): Promise<string> {
  const jar = await cookies();
  const name = openingCookieName(stage);
  const kept = jar.get(name)?.value;
  if (kept === undefined) return "/";
  jar.set(name, "", removedCookieOptions(stage));
  return openingAddress(kept) ?? "/";
}

function signInSetup(): SignInSetup {
  const settings = readGoogleSignInSettings();
  if (!settings) return null;
  return { google: googleOf(settings), campusEnding: settings.campusEnding };
}

/**
 * Answers the address Google sends the person back to: signs them in and
 * opens the app, or opens the sign-in page with the reason. Everything in
 * the address comes from outside, and where the person goes next is
 * always an address written here.
 */
export async function returnFromGoogle(request: Request): Promise<never> {
  const stage = currentStage();
  const sent = new URL(request.url).searchParams;
  const origin = appOriginOf((name) => request.headers.get(name), stage);
  const finished = await finishSignIn(
    database(),
    signInSetup(),
    {
      code: googleCodeIn(sent),
      attempt: await takeAttempt(sent.get("state") ?? "", stage),
      returnAddress: origin ? `${origin}${RETURN_PATH}` : null,
    },
    new Date(),
  );
  if (finished.result !== "signed_in") {
    redirect(refusalAddress(finished.result));
  }

  // No lifetime is set, so the browser forgets the cookie when it closes.
  (await cookies()).set(
    sessionCookieName(stage),
    finished.sessionToken,
    signInCookieOptions(stage),
  );
  const wasOthers = await stopOthersNotifications(finished.sessionToken, stage);
  const opening = await takeOpeningAddress(stage);
  // A page kept for someone else is not for the person who signed in.
  redirect(wasOthers ? "/" : opening);
}
