import { and, eq, inArray, isNull, type SQL, sql } from "drizzle-orm";
import { stageInSql } from "@/academic-periods/semester-in-sql";
import { students } from "@/db/schema";
import { dormsOfGroup } from "@/dorms/dorm-groups";
import { type DormDay, dormInSql } from "@/dorms/resident-condition";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import { type DashboardFilters, NO_AGENCY } from "./dashboard-address";
import { type DormChoice, EVERY_DORM, NO_DORM } from "./dorm-choices";

const NOBODY = sql`false`;

/** The days the filters read, once for every condition of the filters. */
export interface DashboardCohorts {
  /**
   * The day the Tahapan filter reads each student's own Tahapan on. Null
   * while no academic period runs: nobody is in a tahap then.
   */
  stages: string | null;
  /** The day the Asrama filter reads the dorm rule on. */
  dorms: DormDay;
}

function inStage(
  stageNo: number | null,
  stageDay: string | null,
): SQL | undefined {
  if (stageNo === null) return undefined;
  if (stageDay === null) return NOBODY;
  return eq(stageInSql(stageDay), stageNo);
}

function fromAgency(agency: string | null): SQL | undefined {
  if (agency === null) return undefined;
  if (agency === NO_AGENCY) return isNull(students.originAgency);
  return eq(students.originAgency, agency);
}

/** The students of an Asrama choice, by the dorm the residents rule gives. */
function ofDorm(choice: DormChoice | null, dormDay: DormDay): SQL | undefined {
  if (choice === null) return undefined;
  const dorm = dormInSql(dormDay);
  if (choice === EVERY_DORM) return sql`${dorm} is not null`;
  if (choice === NO_DORM) return sql`${dorm} is null`;
  return inArray(dorm, [...dormsOfGroup(choice)]);
}

/** The conditions of the filters that compare one column with the choice. */
function plainChoices(filters: DashboardFilters): (SQL | undefined)[] {
  const { studyProgramId, entryPath, province } = filters;
  const { affirmation, seedling, international } = filters;
  return [
    studyProgramId === null
      ? undefined
      : eq(students.studyProgramId, studyProgramId),
    entryPath === null ? undefined : eq(students.entryPath, entryPath),
    province === null ? undefined : eq(students.province, province),
    affirmation === null ? undefined : eq(students.isAffirmation, affirmation),
    seedling === null ? undefined : eq(students.isSeedling, seedling),
    international === null
      ? undefined
      : eq(students.isInternational, international),
  ];
}

/**
 * The students every number of the Dashboard counts: the Aktif ones among
 * those the account sees, that match the filters.
 */
export function dashboardStudents(
  visible: SQL,
  filters: DashboardFilters,
  cohorts: DashboardCohorts,
): SQL {
  return (
    and(
      visible,
      ACTIVE_MEMBER,
      inStage(filters.stageNo, cohorts.stages),
      ...plainChoices(filters),
      fromAgency(filters.originAgency),
      ofDorm(filters.dorm, cohorts.dorms),
    ) ?? NOBODY
  );
}
