/**
 * Who a poster is for: the students of these angkatan and these study
 * programs, both at once. An empty list leaves out no one, so two empty
 * lists are every student.
 */
export interface PosterAudience {
  cohortYears: number[];
  studyProgramIds: number[];
}

/** A study program the form offers. */
export interface ProgramChoice {
  id: number;
  name: string;
}

/** The angkatan and study programs there are to pick from. */
export interface AudienceChoices {
  cohortYears: number[];
  programs: ProgramChoice[];
}

/** "Sasaran": every student, or certain ones. */
export const AUDIENCE_KINDS = ["all", "some"] as const;

export type AudienceKind = (typeof AUDIENCE_KINDS)[number];

export const AUDIENCE_TITLES: Record<AudienceKind, string> = {
  all: "Semua mahasiswa",
  some: "Mahasiswa tertentu",
};

export function audienceKind(audience: PosterAudience): AudienceKind {
  const { cohortYears, studyProgramIds } = audience;
  return cohortYears.length + studyProgramIds.length === 0 ? "all" : "some";
}

/** Who a poster is for, in words, such as "D3 Pajak, angkatan 2025". */
export function audienceWords(
  audience: PosterAudience,
  programs: readonly ProgramChoice[],
): string {
  if (audienceKind(audience) === "all") return AUDIENCE_TITLES.all;
  const names = programs
    .filter(({ id }) => audience.studyProgramIds.includes(id))
    .map(({ name }) => name);
  const years = audience.cohortYears.join(", ");
  if (years === "") return names.join(", ");
  if (names.length === 0) return `Angkatan ${years}`;
  return `${names.join(", ")}, angkatan ${years}`;
}
