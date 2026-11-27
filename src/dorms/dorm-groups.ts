import { DORM_NAMES, type DormId } from "./dorms";

/**
 * The dorms as a choice of dorm offers them, as the prototype names
 * them: Wismantara is one, for its men and its women.
 */
const DORM_GROUPS = {
  wismantara: ["wismantara_putra", "wismantara_putri"],
  dana_rakca: ["dana_rakca"],
  cipta_bakti: ["cipta_bakti"],
} as const satisfies Record<string, readonly DormId[]>;

export type DormGroup = keyof typeof DORM_GROUPS;

/** The dorm groups, in the order a choice offers them. */
export const DORM_GROUP_IDS: readonly DormGroup[] = [
  "wismantara",
  "dana_rakca",
  "cipta_bakti",
];

const DORM_GROUP_NAMES: Record<DormGroup, string> = {
  wismantara: "Asrama Wismantara",
  dana_rakca: DORM_NAMES.dana_rakca,
  cipta_bakti: DORM_NAMES.cipta_bakti,
};

/** The dorms a group stands for. */
export function dormsOfGroup(group: DormGroup): readonly DormId[] {
  return DORM_GROUPS[group];
}

export function dormGroupName(group: DormGroup): string {
  return DORM_GROUP_NAMES[group];
}
