import type { Punishment } from "./violation-ids";

/*
 * The follow-ups of a violation that BAM holds on a day of the week, and
 * so may be missed. Read by the screen parts in the browser, so nothing
 * here may take from the database code.
 */

/** The Hukuman of a violation that BAM follows up: Binsik on Sunday, TKS on Saturday. */
export const HELD_PUNISHMENTS = [
  "direct_action",
  "tks",
] as const satisfies readonly Punishment[];

export type HeldPunishment = (typeof HELD_PUNISHMENTS)[number];

/** How BAM and its handbook call each of them. */
export const FOLLOW_UP_NAMES: Record<HeldPunishment, string> = {
  direct_action: "Binsik",
  tks: "TKS",
};

export function isHeldPunishment(
  punishment: Punishment,
): punishment is HeldPunishment {
  return HELD_PUNISHMENTS.some((held) => held === punishment);
}
