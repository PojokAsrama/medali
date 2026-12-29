import { and, count, type SQL, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { dormInSql } from "@/dorms/resident-condition";
import type { ResidentGroup } from "./activity-audience";

function isDorm(dorm: string | null): dorm is DormId {
  return DORM_IDS.some((id) => id === dorm);
}

/**
 * How many residents there are today of each dorm, religion and study
 * program, among the students an account may see: Ketua Program Studi
 * counts those of their program only. While no academic period runs no
 * semester is known, so only Internasional and Pembibitan students count
 * as residents. Enough to count the Peserta of every activity.
 */
export async function countResidentGroups(
  db: Database,
  visible: SQL,
  day?: string,
): Promise<ResidentGroup[]> {
  const dormDay = await readDormDay(db, day);
  return countGroupsBy(db, visible, dormInSql(dormDay));
}

/**
 * How many residents there are of each dorm, religion and study program,
 * among the students `visible` holds, each in the dorm `dorm` gives them;
 * a student it gives none is not counted.
 */
export async function countGroupsBy(
  db: Database,
  visible: SQL,
  dorm: SQL<DormId | null>,
): Promise<ResidentGroup[]> {
  const counted = await db
    .select({
      dorm,
      religion: students.religion,
      studyProgramId: students.studyProgramId,
      residents: count(),
    })
    .from(students)
    .where(and(visible, sql`${dorm} is not null`))
    // By its place in the list: the rule holds values of its own, so the
    // database would not take it written a second time for the same one.
    .groupBy(sql`1`, students.religion, students.studyProgramId);

  const groups: ResidentGroup[] = [];
  for (const { dorm: livesIn, ...group } of counted) {
    if (isDorm(livesIn)) groups.push({ ...group, dorm: livesIn });
  }
  return groups;
}
