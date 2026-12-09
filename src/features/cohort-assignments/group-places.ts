import { groupCode } from "@/ui/group-code";
import type { GroupNumber } from "./fix-check";
import { batchLabel } from "./intake-summary";
import type { DraftGroup } from "./stored-assignment";

/** Where a group stands in its Tahapan: its program studi and jalur. */
export type Place = Pick<GroupNumber, "studyProgramId" | "entryPath">;

/** A program studi and jalur "Tambah kelompok" offers. */
export interface GroupPlace extends Place {
  /** The program studi, with "(alih program)" after it for that jalur. */
  label: string;
  /** The code the next group of the place gets, as its first name. */
  nextName: string;
}

type PlacedGroup = Pick<
  DraftGroup,
  "studyProgramId" | "entryPath" | "number" | "programName" | "programCode"
>;

export function isAt(place: Place, group: Place): boolean {
  return (
    group.studyProgramId === place.studyProgramId &&
    group.entryPath === place.entryPath
  );
}

/**
 * The number of a new group of a program studi and jalur: one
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

/** Where a waiting student would stand, named as a group of theirs would be. */
type WaitingPlace = Omit<PlacedGroup, "number">;

/**
 * Each program studi and jalur that the groups of the draft of a Tahapan
 * hold, once, in the order of the groups, then each that a waiting
 * student who is in no group of the draft holds and the groups do not, so
 * a group can be made for them; each with the code a new group there
 * would get.
 */
export function groupPlaces(
  stage: number,
  groups: PlacedGroup[],
  liveNumbers: GroupNumber[],
  outside: WaitingPlace[] = [],
): GroupPlace[] {
  const places: GroupPlace[] = [];
  const numbers = [...groups, ...liveNumbers];
  for (const group of [...groups, ...outside]) {
    if (places.some((place) => isAt(place, group))) continue;
    const number = nextNumber(group, numbers);
    places.push({
      studyProgramId: group.studyProgramId,
      entryPath: group.entryPath,
      label: batchLabel(group),
      nextName: groupCode({ ...group, stage, number }),
    });
  }
  return places;
}
