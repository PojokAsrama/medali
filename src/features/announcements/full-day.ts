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
  /** Some of the students who see the most posters on that day. */
  group: StudentGroup;
  /** Whether none of the students the poster is for has room that day. */
  isFullForAll: boolean;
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
  const meant = groups.filter((group) => isFor(asked, group));
  const full = meant.flatMap((group) => {
    const seen = others.filter((other) => isFor(other, group));
    const day = firstFullDay(asked, seen);
    return day === null ? [] : [{ day, group }];
  });
  const [first] = full.sort((one, other) => one.day.localeCompare(other.day));
  if (first === undefined) return null;
  const onThatDay = full.filter(({ day }) => day === first.day);
  return { ...first, isFullForAll: onThatDay.length === meant.length };
}
