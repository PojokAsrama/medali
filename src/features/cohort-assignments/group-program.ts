import { batchLabel } from "./intake-summary";
import type { DraftGroup, Place } from "./stored-assignment";

/** What a group holding students of more than one place shows as its program studi. */
export const MIXED_LABEL = "Campuran";

type LabelledGroup = Pick<
  DraftGroup,
  "studyProgramId" | "entryPath" | "programName"
> & { members: Place[] };

function holdsOtherPlaces(group: LabelledGroup): boolean {
  return group.members.some(
    (member) =>
      member.studyProgramId !== group.studyProgramId ||
      member.entryPath !== group.entryPath,
  );
}

/**
 * The program studi a group shows: its own, or "Campuran" while it holds
 * a member of another program studi or jalur. The group keeps its own
 * for everything else, such as the mentors of the same jurusan first.
 */
export function groupProgramLabel(group: LabelledGroup): string {
  if (holdsOtherPlaces(group)) return MIXED_LABEL;
  return batchLabel(group);
}
