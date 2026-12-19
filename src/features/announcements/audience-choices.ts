import { desc } from "drizzle-orm";
import { NOT_REMOVED } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { listStudyPrograms } from "@/db/study-programs";
import type { Parsed } from "@/parsed";
import type { AudienceChoices, PosterAudience } from "./poster-audience";
import { UNKNOWN_AUDIENCE } from "./poster-input";

/** Every angkatan that has a student, the newest first, and every prodi. */
export async function readAudienceChoices(
  db: Database,
): Promise<AudienceChoices> {
  const [cohorts, programs] = await Promise.all([
    db
      .selectDistinct({ cohortYear: students.cohortYear })
      .from(students)
      .where(NOT_REMOVED)
      .orderBy(desc(students.cohortYear)),
    listStudyPrograms(db),
  ]);
  return { cohortYears: cohorts.map((row) => row.cohortYear), programs };
}

/** The refusal of a study program that does not exist, or null. */
export async function unknownProgramRefusal(
  db: Database,
  { studyProgramIds }: PosterAudience,
): Promise<Extract<Parsed<never>, { ok: false }> | null> {
  if (studyProgramIds.length === 0) return null;
  const known = new Set((await listStudyPrograms(db)).map(({ id }) => id));
  if (studyProgramIds.every((id) => known.has(id))) return null;
  return { ok: false, error: UNKNOWN_AUDIENCE };
}
