import { and, count, type SQL, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import type { ListCohorts } from "./list-cohorts";
import { HAS_STAGE } from "./stage-origin-conditions";
import { found } from "./student-list";
import { NO_AGENCY, type StudentListFilters } from "./student-list-address";

/** The choices of the top bar that are counted by a value of the student. */
export interface GroupedCounts {
  /** By the id of the program studi. */
  programs: Map<number, number>;
  /** By the number of the students' own Tahapan. */
  stages: Map<number, number>;
  /** By the name of the provinsi. Students without one are under none. */
  provinces: Map<string, number>;
  /** By the name of the instansi, and by `NO_AGENCY` for students of none. */
  agencies: Map<string, number>;
}

type GroupKind = "program" | "stage" | "province" | "agency";

const NO_NUMBER = sql<number | null>`null::integer`;
const NO_NAME = sql<string | null>`null::text`;

const KIND: Record<GroupKind, SQL<GroupKind>> = {
  program: sql`'program'`,
  stage: sql`'stage'`,
  province: sql`'province'`,
  agency: sql`'agency'`,
};

interface GroupRow {
  kind: GroupKind;
  number: number | null;
  name: string | null;
  held: number;
}

function readRows(rows: GroupRow[]): GroupedCounts {
  const counts: GroupedCounts = {
    programs: new Map(),
    stages: new Map(),
    provinces: new Map(),
    agencies: new Map(),
  };
  for (const row of rows) {
    if (row.kind === "program" && row.number !== null) {
      counts.programs.set(row.number, row.held);
    } else if (row.kind === "stage" && row.number !== null) {
      counts.stages.set(row.number, row.held);
    } else if (row.kind === "province" && row.name !== null) {
      counts.provinces.set(row.name, row.held);
    } else if (row.kind === "agency") {
      counts.agencies.set(row.name ?? NO_AGENCY, row.held);
    }
  }
  return counts;
}

/**
 * How many students each program studi, Tahapan, provinsi and instansi
 * holds, in one question to the database. Each is counted with every
 * other filter applied and without its own.
 */
export async function countGroups(
  db: Database,
  limit: RowLimit,
  filters: StudentListFilters,
  cohorts: ListCohorts,
): Promise<GroupedCounts> {
  const byProgram = db
    .select({
      kind: KIND.program,
      number: students.studyProgramId,
      name: NO_NAME,
      held: count(),
    })
    .from(students)
    .where(found(limit, { ...filters, studyProgramId: null }, cohorts))
    .groupBy(students.studyProgramId);
  const byStage = db
    .select({
      kind: KIND.stage,
      number: students.stage,
      name: NO_NAME,
      held: count(),
    })
    .from(students)
    .where(and(found(limit, { ...filters, stageNo: null }, cohorts), HAS_STAGE))
    .groupBy(students.stage);
  const byProvince = db
    .select({
      kind: KIND.province,
      number: NO_NUMBER,
      name: students.province,
      held: count(),
    })
    .from(students)
    .where(found(limit, { ...filters, province: null }, cohorts))
    .groupBy(students.province);
  const byAgency = db
    .select({
      kind: KIND.agency,
      number: NO_NUMBER,
      name: students.originAgency,
      held: count(),
    })
    .from(students)
    .where(found(limit, { ...filters, originAgency: null }, cohorts))
    .groupBy(students.originAgency);
  // The first question gives the answer its types, so it is one whose
  // number may be empty.
  return readRows(await unionAll(byProvince, byAgency, byProgram, byStage));
}
