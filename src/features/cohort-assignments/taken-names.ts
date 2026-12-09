import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { mentorGroups, studyPrograms } from "@/db/schema";
import { groupName } from "@/ui/group-code";
import type { DraftGroup } from "./stored-assignment";

/** The names the groups in force of these angkatan are shown by. */
async function readLiveNames(
  db: Database,
  cohortYears: number[],
): Promise<string[]> {
  const rows = await db
    .select({
      cohortYear: mentorGroups.cohortYear,
      entryPath: mentorGroups.entryPath,
      number: mentorGroups.number,
      name: mentorGroups.name,
      programCode: studyPrograms.code,
    })
    .from(mentorGroups)
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .where(
      and(
        inArray(mentorGroups.cohortYear, cohortYears),
        isNull(mentorGroups.endedAt),
      ),
    );
  return rows.map(groupName);
}

/**
 * The names a group of a draft may not be given: those the other groups
 * of the draft are shown by, and those of the groups in force of the
 * angkatan given and of the angkatan of the draft's groups.
 */
export async function readTakenNames(
  db: Database,
  cohortYears: number[],
  groups: DraftGroup[],
  exceptGroupId: string | null = null,
): Promise<string[]> {
  const others = groups.filter((group) => group.id !== exceptGroupId);
  const years = [...cohortYears, ...groups.map((group) => group.cohortYear)];
  const live = await readLiveNames(db, years);
  return [...others.map(groupName), ...live];
}
