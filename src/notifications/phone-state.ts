/** What a phone can do and has allowed, as its browser says. */
export interface PhoneFacts {
  /** Whether the browser can show notifications at all. */
  canNotify: boolean;
  isIphone: boolean;
  fromHomeScreen: boolean;
  permission: "default" | "granted" | "denied";
  /** Whether the browser still holds its own part of being turned on. */
  hasSubscription: boolean;
}

/** What the card shows for a phone. */
export type PhoneState = "install" | "unable" | "blocked" | "off" | "on";

/**
 * What the card shows. A phone is on only when the server and its browser
 * agree; an iPhone can only turn it on from the icon on its home screen.
 */
export function phoneStateOf(
  facts: PhoneFacts,
  isTurnedOn: boolean,
): PhoneState {
  if (facts.isIphone && !facts.fromHomeScreen) return "install";
  if (!facts.canNotify) return "unable";
  if (facts.permission === "denied") return "blocked";
  const isAllowed = facts.permission === "granted";
  return isTurnedOn && isAllowed && facts.hasSubscription ? "on" : "off";
}
