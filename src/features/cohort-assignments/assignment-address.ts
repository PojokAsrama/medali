import { isUuid } from "@/db/is-uuid";
import { firstParam, type SearchParams } from "@/ui/search-params";
import { stageOf } from "./forming-input";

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
 * The address of the tab with one Tahapan chosen, and with the members
 * of one of its groups shown when a group is named.
 */
export function stageAddress(
  stage: number,
  openGroupId: string | null = null,
): string {
  const params = new URLSearchParams({ tahap: String(stage) });
  if (openGroupId !== null) params.set("kelompok", openGroupId);
  return `${ASSIGNMENT_ADDRESS}?${params}`;
}
