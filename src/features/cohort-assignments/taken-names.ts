import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { mentorGroups, studyPrograms } from "@/db/schema";
import { groupName } from "@/ui/group-code";
import type { DraftGroup } from "./stored-assignment";

/** The names the groups in force of a Tahapan are shown by. */
async function readLiveNames(db: Database, stage: number): Promise<string[]> {
  const rows = await db
    .select({
      stage: mentorGroups.stage,
      entryPath: mentorGroups.entryPath,
      number: mentorGroups.number,
      name: mentorGroups.name,
      programCode: studyPrograms.code,
    })
    .from(mentorGroups)
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .where(and(eq(mentorGroups.stage, stage), isNull(mentorGroups.endedAt)));
  return rows.map(groupName);
}

/**
 * The names a group of the draft of a Tahapan may not be given: those the
 * other groups of the draft are shown by, and those of the groups in
 * force of the Tahapan.
 */
export async function readTakenNames(
  db: Database,
  stage: number,
  groups: DraftGroup[],
  exceptGroupId: string | null = null,
): Promise<string[]> {
  const others = groups.filter((group) => group.id !== exceptGroupId);
  const live = await readLiveNames(db, stage);
  return [...others.map(groupName), ...live];
}
