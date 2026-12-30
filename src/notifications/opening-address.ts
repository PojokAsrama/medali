import { signInCookieName, signInCookieOptions } from "@/auth/sign-in-cookies";
import type { Stage } from "@/settings";

/**
 * The pages a notification may open, by the name in its address. Only a
 * page of this list is ever opened, also after a sign-in, so an address
 * made by someone else leads nowhere.
 */
const PAGES = new Map([["kegiatan", "/asrama/kegiatan"]]);

/** Long enough to sign in with Google in between. */
const KEPT_SECONDS = 30 * 60;

/** The page of a name, or null for a name that is not on the list. */
export function openingAddress(name: string): string | null {
  return PAGES.get(name) ?? null;
}

/** The cookie that keeps where to go while the person signs in. */
export function openingCookieName(stage: Stage): string {
  return signInCookieName("medali-tujuan", stage);
}

export function openingCookieOptions(stage: Stage) {
  return { ...signInCookieOptions(stage), maxAge: KEPT_SECONDS } as const;
}
