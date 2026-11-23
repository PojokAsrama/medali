import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { mentorGroups, studyPrograms } from "@/db/schema";
import { groupName } from "@/ui/group-code";
import type { DraftGroup } from "./stored-assignment";

/** The names the groups in force of an angkatan are shown by. */
async function readLiveNames(
  db: Database,
  cohortYear: number,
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
        eq(mentorGroups.cohortYear, cohortYear),
        isNull(mentorGroups.endedAt),
      ),
    );
  return rows.map(groupName);
}

/**
 * The names a group of a draft may not be given: those the other groups
 * of the draft and the groups in force of its angkatan are shown by.
 */
export async function readTakenNames(
  db: Database,
  cohortYear: number,
  groups: DraftGroup[],
  exceptGroupId: string | null = null,
): Promise<string[]> {
  const others = groups.filter((group) => group.id !== exceptGroupId);
  const live = await readLiveNames(db, cohortYear);
  return [...others.map(groupName), ...live];
}
