import { type SQL, sql } from "drizzle-orm";
import { academicPeriods, students } from "@/db/schema";
import { SEMESTERS } from "./entered-semester";
import { STAGES } from "./stages";

/**
 * How many academic periods began after the day a student row's Semester
 * and Tahapan were set, up to and on `day`: none for a student who is not
 * Aktif, who does not move.
 */
function stepsSql(day: string): SQL<number> {
  return sql<number>`(case when ${students.status} = 'active' then (
    select count(*)::int from ${academicPeriods}
    where ${academicPeriods.startsOn} > ${students.semesterSetOn}
      and ${academicPeriods.startsOn} <= ${day}::date
  ) else 0 end)`;
}

/**
 * The Semester a student row is in on a day, worked out by the database
 * for a read of many students: the same answer as `placeOn`, which a
 * check confirms.
 */
export function semesterInSql(day: string): SQL<number> {
  return sql<number>`least(${SEMESTERS.length}, ${students.semester} + ${stepsSql(day)})`;
}

/**
 * The Tahapan a student row is in on a day, 1 for Penanaman, worked out
 * by the database: the same answer as `placeOn`, which a check confirms.
 */
export function stageInSql(day: string): SQL<number> {
  return sql<number>`least(${STAGES.length}, ${students.stage}
    + (${students.semesterInStage} - 1 + ${stepsSql(day)}) / 2)`;
}
