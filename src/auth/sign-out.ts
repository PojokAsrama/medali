import { cookies } from "next/headers";
import { database } from "@/db/database";
import { phoneCookieName } from "@/notifications/phone-cookie";
import { turnOffPhone } from "@/notifications/phones";
import { currentStage } from "@/settings";
import { sessionCookieName } from "./session-token";
import { endSession } from "./sessions";
import { removedCookieOptions } from "./sign-in-cookies";

/**
 * Ends the Google sign-in of this browser, when it has one, and stops the
 * notifications on it.
 */
export async function signOut(): Promise<void> {
  const stage = currentStage();
  const jar = await cookies();
  const phoneName = phoneCookieName(stage);
  const phoneToken = jar.get(phoneName)?.value;
  if (phoneToken) {
    await turnOffPhone(database(), phoneToken);
    jar.set(phoneName, "", removedCookieOptions(stage));
  }
  const name = sessionCookieName(stage);
  const token = jar.get(name)?.value;
  if (!token) return;
  await endSession(database(), token, new Date());
  jar.set(name, "", removedCookieOptions(stage));
}
