import { and, count, eq, type SQL, sum } from "drizzle-orm";
import { semesterInSql, stageInSql } from "@/academic-periods/semester-in-sql";
import { latestAssessments } from "@/character-scores/latest-assessments";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import type { PlaceCount } from "./student-numbers";
import type { ScoreGroup } from "./tahap-scores";

/**
 * How many active students each Semester and Tahapan of their own holds
 * on a day, of every program. It holds no names, so it is the same for
 * everyone who opens the page; only a row for each pair leaves the
 * database.
 */
export async function readPlaceCounts(
  db: Database,
  day: string,
): Promise<PlaceCount[]> {
  const active = db
    .select({
      semester: semesterInSql(day).as("semester"),
      stage: stageInSql(day).as("stage"),
    })
    .from(students)
    .where(ACTIVE_MEMBER)
    .as("active_students");
  return db
    .select({
      semester: active.semester,
      stage: active.stage,
      students: count(),
    })
    .from(active)
    .groupBy(active.semester, active.stage);
}

/**
 * The latest scores of the assessed active students `visible` lets
 * through, added up by their own Tahapan on a day and by the total of the
 * six scores. A student with no assessment is left out. Only those sums
 * leave the database, never a student's own scores.
 */
export async function readScoreGroups(
  db: Database,
  visible: SQL,
  day: string,
): Promise<ScoreGroup[]> {
  const latest = latestAssessments(db);
  const assessed = db
    .select({
      stage: stageInSql(day).as("stage"),
      total: latest.total,
      scoreM: latest.scoreM,
      scoreE: latest.scoreE,
      scoreD: latest.scoreD,
      scoreA: latest.scoreA,
      scoreL: latest.scoreL,
      scoreI: latest.scoreI,
    })
    .from(students)
    .innerJoin(latest, eq(latest.studentId, students.id))
    .where(and(visible, ACTIVE_MEMBER))
    .as("assessed");
  const rows = await db
    .select({
      stage: assessed.stage,
      total: assessed.total,
      students: count(),
      M: sum(assessed.scoreM).mapWith(Number),
      E: sum(assessed.scoreE).mapWith(Number),
      D: sum(assessed.scoreD).mapWith(Number),
      A: sum(assessed.scoreA).mapWith(Number),
      L: sum(assessed.scoreL).mapWith(Number),
      I: sum(assessed.scoreI).mapWith(Number),
    })
    .from(assessed)
    .groupBy(assessed.stage, assessed.total);
  return rows.map(({ stage, total, students, ...sums }) => ({
    stage,
    total,
    students,
    sums,
  }));
}
