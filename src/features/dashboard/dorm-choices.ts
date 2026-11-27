import {
  DORM_GROUP_IDS,
  type DormGroup,
  dormsOfGroup,
} from "@/dorms/dorm-groups";
import { DORM_IDS, type DormId } from "@/dorms/dorms";

/** The Asrama choice of the residents of every dorm. */
export const EVERY_DORM = "semua";
/** The Asrama choice of the Aktif students who live in no dorm. */
export const NO_DORM = "non";

export type DormChoice = typeof EVERY_DORM | DormGroup | typeof NO_DORM;

/** The Asrama choices, in the order the filter offers them. */
export const DORM_CHOICES: readonly DormChoice[] = [
  EVERY_DORM,
  ...DORM_GROUP_IDS,
  NO_DORM,
];

/**
 * How many students each Asrama choice gives, from how many live in each
 * dorm and how many in none, under null.
 */
export function heldByDormChoice(
  byDorm: ReadonlyMap<DormId | null, number>,
): Map<DormChoice, number> {
  let residents = 0;
  for (const dorm of DORM_IDS) residents += byDorm.get(dorm) ?? 0;
  const held = new Map<DormChoice, number>([[EVERY_DORM, residents]]);
  for (const group of DORM_GROUP_IDS) {
    let inGroup = 0;
    for (const dorm of dormsOfGroup(group)) inGroup += byDorm.get(dorm) ?? 0;
    held.set(group, inGroup);
  }
  held.set(NO_DORM, byDorm.get(null) ?? 0);
  return held;
}
