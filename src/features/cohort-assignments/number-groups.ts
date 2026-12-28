import { and, eq, max } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { mentorGroups } from "@/db/schema";
import { KEEPS_NUMBER } from "@/mentoring/old-group";
import type { GroupToSave } from "./replace-draft";

/** Where a group stands in its Tahapan: program studi and jalur. */
type Place = Pick<GroupToSave, "studyProgramId" | "entryPath">;

/** Where a group stands among the others and its number there. */
type GroupNumber = Place & Pick<GroupToSave, "number">;

/** The highest number among the groups in force of one place. */
export interface HighestNumber extends Place {
  highest: number;
}

function highestFor(group: GroupNumber, live: HighestNumber[]): number {
  const found = live.find(
    (one) =>
      one.studyProgramId === group.studyProgramId &&
      one.entryPath === group.entryPath,
  );
  return found?.highest ?? 0;
}

/**
 * Numbers the formed groups after the groups already in force of the same
 * Tahapan, program studi and jalur, so that fixing them never asks for a
 * number that is taken. Without such a group the numbers stay from 1.
 */
export function numberAfterLive<G extends GroupNumber>(
  groups: G[],
  live: HighestNumber[],
): G[] {
  return groups.map((group) => ({
    ...group,
    number: group.number + highestFor(group, live),
  }));
}

/**
 * The highest number of each program studi and jalur among the groups in
 * force of a Tahapan and its "Kelompok lama".
 */
export async function readHighestNumbers(
  db: Database,
  stage: number,
): Promise<HighestNumber[]> {
  const rows = await db
    .select({
      studyProgramId: mentorGroups.studyProgramId,
      entryPath: mentorGroups.entryPath,
      highest: max(mentorGroups.number),
    })
    .from(mentorGroups)
    .where(and(eq(mentorGroups.stage, stage), KEEPS_NUMBER))
    .groupBy(mentorGroups.studyProgramId, mentorGroups.entryPath);
  return rows.map((row) => ({ ...row, highest: row.highest ?? 0 }));
}
