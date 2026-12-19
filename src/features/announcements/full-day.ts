import type { PosterAudience } from "./poster-audience";
import { firstFullDay, type PosterDays } from "./poster-days";

/** Students who see the same posters: one angkatan of one study program. */
export interface StudentGroup {
  cohortYear: number;
  studyProgramId: number;
  programName: string;
}

export interface FullDay {
  day: string;
  group: StudentGroup;
}

function isFor(audience: PosterAudience, group: StudentGroup): boolean {
  const { cohortYears, studyProgramIds } = audience;
  return (
    (cohortYears.length === 0 || cohortYears.includes(group.cohortYear)) &&
    (studyProgramIds.length === 0 ||
      studyProgramIds.includes(group.studyProgramId))
  );
}

/**
 * The first day on which some of the students a poster is for see the
 * most posters already, with who they are, or null when there is room.
 */
export function firstDayTooFull(
  asked: PosterDays & PosterAudience,
  others: readonly (PosterDays & PosterAudience)[],
  groups: readonly StudentGroup[],
): FullDay | null {
  let first: FullDay | null = null;
  for (const group of groups.filter((one) => isFor(asked, one))) {
    const seen = others.filter((other) => isFor(other, group));
    const day = firstFullDay(asked, seen);
    if (day !== null && (first === null || day < first.day)) {
      first = { day, group };
    }
  }
  return first;
}
