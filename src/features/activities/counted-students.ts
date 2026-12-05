import { and, eq, or, type SQL, sql } from "drizzle-orm";
import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { stageInSql } from "@/academic-periods/semester-in-sql";
import { readAcademicPeriods } from "@/academic-periods/stored-periods";
import type { Database } from "@/db/connect";
import { activitySchedules, ppksActivities, students } from "@/db/schema";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import { takingPartIn } from "./chosen-students";
import { readParticipantCounts } from "./cohort-counts";
import { ofKind } from "./list-schedules";
import { type ParticipantCounts, semesterIn } from "./participants";
import type { ScheduleKind } from "./schedule-list-address";
import { ofSemesterIn } from "./student-schedules";

/**
 * The Aktif students a PPKS schedule is meant for, by the rule the
 * student's own page chooses their schedules with: in the period that
 * runs, those whose own Tahapan holds the semester of its activity; in
 * any other, those of an angkatan in that semester during the period it
 * keeps.
 */
function meantByCounts(
  counts: ParticipantCounts,
  periods: readonly AcademicPeriod[],
): SQL {
  const { running } = counts;
  const others = periods.filter((period) => period.id !== running?.periodId);
  const meant: SQL[] = [];
  for (const { cohortYear } of counts.cohorts) {
    const ofSemester = ofSemesterIn(
      others.flatMap((period) => {
        const semester = semesterIn(cohortYear, period);
        return semester === null
          ? []
          : [{ periodId: period.id, semesters: [semester] }];
      }),
    );
    if (ofSemester === undefined) continue;
    meant.push(sql`${eq(students.cohortYear, cohortYear)} and (${ofSemester})`);
  }
  if (running !== null) {
    const ofStage = and(
      eq(activitySchedules.academicPeriodId, running.periodId),
      eq(sql`(${ppksActivities.semester} + 1) / 2`, stageInSql(running.day)),
    );
    if (ofStage) meant.push(ofStage);
  }
  const ofAny = or(...meant) ?? sql`false`;
  return sql`(${ACTIVE_MEMBER}) and (${ofAny})`;
}

/**
 * The students whose photos count at the schedules of a kind: only those
 * a schedule is meant for now, as for Hadir. The photo of a student taken
 * out of an extra activity, or of one whose PPKS schedule moved to a
 * period in which they are in another semester, stays to be
 * decided but counts nowhere.
 */
export async function countedAt(
  db: Database,
  kind: ScheduleKind,
): Promise<SQL> {
  if (kind === "extra") return takingPartIn(activitySchedules.id);
  const [counts, periods] = await Promise.all([
    readParticipantCounts(db),
    readAcademicPeriods(db),
  ]);
  return meantByCounts(counts, periods);
}

/**
 * The students whose photos count at a schedule of either kind, by the
 * same rule as at one kind. The query this goes in holds the schedule,
 * its activity and the student.
 */
export async function countedAtEither(db: Database): Promise<SQL> {
  const [ppks, extra] = await Promise.all([
    countedAt(db, "ppks"),
    countedAt(db, "extra"),
  ]);
  return sql`((${ofKind("ppks")}) and (${ppks})) or ((${ofKind("extra")}) and (${extra}))`;
}
