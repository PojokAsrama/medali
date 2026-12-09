import { groupCode } from "@/ui/group-code";
import type { GroupNumber } from "./fix-check";
import { batchLabel } from "./intake-summary";
import type { DraftGroup } from "./stored-assignment";

/** Where a group stands: its program studi, angkatan and jalur. */
export type Place = Pick<
  GroupNumber,
  "studyProgramId" | "cohortYear" | "entryPath"
>;

/** A program studi, angkatan and jalur "Tambah kelompok" offers. */
export interface GroupPlace extends Place {
  /**
   * The program studi, with "(alih program)" after it for that jalur,
   * and the angkatan.
   */
  label: string;
  /** The code the next group of the place gets, as its first name. */
  nextName: string;
}

type PlacedGroup = Pick<
  DraftGroup,
  | "studyProgramId"
  | "entryPath"
  | "number"
  | "programName"
  | "programCode"
  | "cohortYear"
>;

export function isAt(place: Place, group: Place): boolean {
  return (
    group.studyProgramId === place.studyProgramId &&
    group.cohortYear === place.cohortYear &&
    group.entryPath === place.entryPath
  );
}

/**
 * The number of a new group of a program studi, angkatan and jalur: one
 * after the highest that a group of the draft or a group in force holds
 * there.
 */
export function nextNumber(place: Place, numbers: GroupNumber[]): number {
  let highest = 0;
  for (const group of numbers) {
    if (isAt(place, group) && group.number > highest) highest = group.number;
  }
  return highest + 1;
}

/**
 * Each program studi, angkatan and jalur that the groups of a draft hold,
 * once, in the order of the groups, with the code a new group there would
 * get.
 */
export function groupPlaces(
  groups: PlacedGroup[],
  liveNumbers: GroupNumber[],
): GroupPlace[] {
  const places: GroupPlace[] = [];
  const numbers = [...groups, ...liveNumbers];
  for (const group of groups) {
    if (places.some((place) => isAt(place, group))) continue;
    const number = nextNumber(group, numbers);
    places.push({
      studyProgramId: group.studyProgramId,
      cohortYear: group.cohortYear,
      entryPath: group.entryPath,
      label: `${batchLabel(group)} · angkatan ${group.cohortYear}`,
      nextName: groupCode({ ...group, number }),
    });
  }
  return places;
}
