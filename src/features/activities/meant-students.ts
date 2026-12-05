import { eq, inArray, type SQL } from "drizzle-orm";
import { stageInSql } from "@/academic-periods/semester-in-sql";
import { levelOf } from "@/academic-periods/stages";
import { students } from "@/db/schema";
import { meantByChoice } from "./chosen-students";
import {
  isSamePeriod,
  meantCohortYears,
  type ParticipantCounts,
} from "./participants";
import type { ScheduleRow } from "./schedule-row";

type Meant = Pick<ScheduleRow, "id" | "target" | "period">;

/**
 * The students a schedule is meant for, whatever their status, as a
 * condition on the students: for a PPKS activity of the period that runs,
 * those whose own Tahapan holds its semester; of another period, those of
 * the angkatan in its semester during that period; and for an extra
 * activity those it names who were students in that period. Undefined
 * when it is meant for no angkatan. The caller keeps only the Aktif ones.
 */
export function meantStudents(
  schedule: Meant,
  counts: ParticipantCounts,
): SQL | undefined {
  const { target } = schedule;
  if (target.kind === "chosen") return meantByChoice(schedule.id);
  const { running } = counts;
  if (running !== null && isSamePeriod(schedule.period, running)) {
    return eq(stageInSql(running.day), levelOf(target.semester));
  }
  const years = meantCohortYears(
    counts.cohorts,
    target.semester,
    schedule.period,
  );
  if (years.length === 0) return undefined;
  return inArray(students.cohortYear, years);
}
