import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { answerToNobody } from "@/auth/ask-to-sign-in";
import { currentAccount } from "@/auth/current-account";
import { SIGN_IN_PATH } from "@/auth/sign-in-messages";
import {
  openingAddress,
  openingCookieName,
  openingCookieOptions,
} from "@/notifications/opening-address";
import { currentStage } from "@/settings";

/**
 * Where a pressed notification goes: on to its page, which checks the
 * account itself. Someone who is signed out signs in first, and the page
 * is kept until then.
 */
export async function GET(
  _request: Request,
  context: RouteContext<"/buka/[tujuan]">,
): Promise<never> {
  const { tujuan } = await context.params;
  const account = await currentAccount();
  const address = openingAddress(tujuan) ?? "/";
  const stage = currentStage();
  if (account || answerToNobody(stage) !== "sign-in") redirect(address);
  if (address !== "/") {
    const name = openingCookieName(stage);
    (await cookies()).set(name, tujuan, openingCookieOptions(stage));
  }
  redirect(SIGN_IN_PATH);
}
