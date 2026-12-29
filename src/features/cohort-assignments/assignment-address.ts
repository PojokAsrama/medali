import { isUuid } from "@/db/is-uuid";
import { firstParam, type SearchParams } from "@/ui/search-params";
import { roundOf, stageOf } from "./forming-input";

export const ASSIGNMENT_ADDRESS = "/pengasuh/tetap";

/**
 * The Tahapan the address asks for, 1 for Penanaman to 4 for Pematangan,
 * or null when it names none. Nothing in an address is trusted: what is
 * no Tahapan counts as not asked.
 */
export function readAskedStage(params: SearchParams): number | null {
  return stageOf(firstParam(params.tahap));
}

/**
 * The group whose members the address asks to show, or null when it
 * names none. What has not the shape of a row id counts as not asked.
 */
export function readAskedGroup(params: SearchParams): string | null {
  const asked = firstParam(params.kelompok);
  return isUuid(asked) ? asked : null;
}

/**
 * The regrouping the address asks for, from 1, or null when it names
 * none.
 */
export function readAskedRound(params: SearchParams): number | null {
  const asked = roundOf(firstParam(params.rombak));
  return asked === 0 ? null : asked;
}

/**
 * The address of the tab with one Tahapan chosen, with one of its
 * regroupings when a round from 1 is named, and with the members of one
 * of its groups shown when a group is named.
 */
export function stageAddress(
  stage: number,
  openGroupId: string | null = null,
  round = 0,
): string {
  const params = new URLSearchParams({ tahap: String(stage) });
  if (round > 0) params.set("rombak", String(round));
  if (openGroupId !== null) params.set("kelompok", openGroupId);
  return `${ASSIGNMENT_ADDRESS}?${params}`;
}
