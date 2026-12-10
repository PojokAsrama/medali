import { and, eq, isNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  academicPeriods,
  activitySchedules,
  ppksActivities,
} from "@/db/schema";
import { hourAndMinute } from "@/db/stored-time";
import { type CandidateStudent, takesPart } from "./chosen-participants";
import {
  isMeantByPpks,
  type Participant,
  type PeriodParts,
} from "./participants";
import { readStoredChoice } from "./save-participants";
import type { StatusParts } from "./schedule-status";

/** A student as the rule of who a schedule is meant for reads them. */
type MeantStudent = CandidateStudent & Participant;

/** A schedule a student takes part in, with what its status is told from. */
export interface OwnSchedule extends StatusParts {
  id: string;
}

/**
 * Whether a schedule of a special or additional activity is meant for a
 * student: they were a student in the period it keeps, and it names
 * them, their class or their angkatan.
 */
async function isChosenFor(
  db: Database,
  student: MeantStudent,
  scheduleId: string,
  period: PeriodParts,
): Promise<boolean> {
  const choice = await readStoredChoice(db, scheduleId);
  return choice !== null && takesPart(student, choice, period);
}

/**
 * One schedule, when it is meant for a student: not removed, and of an
 * activity of a semester meant for them in the period the schedule keeps,
 * in the running period one of their own Tahapan, or of a special or
 * additional activity that names the student. Null otherwise, and for a
 * student who is not Aktif. `id` comes from outside and is not trusted.
 * The student's Tahapan is that of `day`, today when none is given.
 */
export async function readOwnSchedule(
  db: Database,
  student: MeantStudent,
  id: string,
  day: string = campusDay(),
): Promise<OwnSchedule | null> {
  if (!student.isActive || !isUuid(id)) return null;
  const [found] = await db
    .select({
      id: activitySchedules.id,
      startsOn: activitySchedules.startsOn,
      endsOn: activitySchedules.endsOn,
      startTime: activitySchedules.startTime,
      uploadCount: activitySchedules.uploadCount,
      uploadUnit: activitySchedules.uploadUnit,
      semester: ppksActivities.semester,
      startYear: academicPeriods.startYear,
      term: academicPeriods.term,
    })
    .from(activitySchedules)
    .innerJoin(
      ppksActivities,
      eq(ppksActivities.id, activitySchedules.activityId),
    )
    .innerJoin(
      academicPeriods,
      eq(academicPeriods.id, activitySchedules.academicPeriodId),
    )
    .where(
      and(eq(activitySchedules.id, id), isNull(activitySchedules.deletedAt)),
    );
  if (!found) return null;
  const { semester, startYear, term, ...schedule } = found;
  const period = { startYear, term };
  const isMeant =
    semester === null
      ? await isChosenFor(db, student, schedule.id, period)
      : isMeantByPpks(
          student,
          semester,
          period,
          await readRunningPeriod(db, day),
        );
  if (!isMeant) return null;
  return { ...schedule, startTime: hourAndMinute(schedule.startTime) };
}
