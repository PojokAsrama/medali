import { signInCookieName, signInCookieOptions } from "@/auth/sign-in-cookies";
import type { Stage } from "@/settings";

/** The longest a browser keeps a cookie: 400 days. */
const KEPT_SECONDS = 400 * 24 * 60 * 60;

/**
 * The cookie by which a phone with notifications turned on is known. It
 * stays when the sign-in ends by itself, as the notifications do.
 */
export function phoneCookieName(stage: Stage): string {
  return signInCookieName("medali-hp", stage);
}

export function phoneCookieOptions(stage: Stage) {
  return { ...signInCookieOptions(stage), maxAge: KEPT_SECONDS } as const;
}
