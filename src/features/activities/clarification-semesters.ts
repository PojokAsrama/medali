import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { campusDay } from "@/academic-periods/campus-day";
import { readAcademicPeriods } from "@/academic-periods/stored-periods";
import {
  type ClosedSemester,
  readClosedSemesters,
} from "@/character-grades/closed-semesters";
import type { Database } from "@/db/connect";
import type { ClarificationSemester } from "./clarification-time";

/** Every stored period, with the day on campus it was closed, if it was. */
export function clarificationSemesters(
  periods: readonly AcademicPeriod[],
  closed: ReadonlyMap<string, Pick<ClosedSemester, "closedAt">>,
): ClarificationSemester[] {
  return periods.map(({ id, startsOn, endsOn }) => {
    const closing = closed.get(id);
    const closedOn = closing === undefined ? null : campusDay(closing.closedAt);
    return { startsOn, endsOn, closedOn };
  });
}

/** Every stored period as the clarification time goes by it, read at once. */
export async function readClarificationSemesters(
  db: Database,
): Promise<ClarificationSemester[]> {
  const [periods, closed] = await Promise.all([
    readAcademicPeriods(db),
    readClosedSemesters(db),
  ]);
  return clarificationSemesters(periods, closed);
}
