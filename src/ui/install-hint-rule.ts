const SHOWN = "medali:iphone-install-hint";

interface Visit {
  userAgent: string;
  /** Whether the app was opened from its icon on the home screen. */
  fromHomeScreen: boolean;
}

/**
 * Whether to show the hint now. A yes is noted on the phone at once, so
 * it comes only once. A phone that cannot note it is never asked, or it
 * would be asked on every page.
 */
export function takeInstallHint(
  { userAgent, fromHomeScreen }: Visit,
  storage: Storage | null,
): boolean {
  if (!userAgent.includes("iPhone") || fromHomeScreen) return false;
  if (storage === null) return false;
  try {
    if (storage.getItem(SHOWN) !== null) return false;
    storage.setItem(SHOWN, "ya");
    return true;
  } catch {
    return false;
  }
}
