import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import { listStudyPrograms, type StudyProgram } from "@/db/study-programs";
import type { Sanction } from "@/discipline-penalties/sanction";
import { runningPeriodNow } from "./running-period-now";
import { type ChoiceCounts, countChoices } from "./student-choice-counts";
import {
  listCohortYears,
  listStudents,
  type StudentPage,
} from "./student-list";
import type { StudentListParams } from "./student-list-address";
import {
  type ListScores,
  readListScores,
  scoreFilterOf,
} from "./student-list-scores";

/** Reads the badges of the students of one page, as the account may see. */
export type SanctionsOf = (
  ids: readonly string[],
) => Promise<ReadonlyMap<string, Sanction>>;

/** Everything the Mahasiswa list shows, besides the detail over it. */
export interface StudentListReads {
  cohortYears: number[];
  programs: StudyProgram[];
  list: StudentPage;
  counts: ChoiceCounts;
  scores: Map<string, ListScores>;
  sanctions: ReadonlyMap<string, Sanction>;
}

/**
 * What the Mahasiswa list shows, read in three rounds: what the filters
 * need, then the page with the counts, then what the rows of the page
 * show. Each round asks its questions together.
 */
export async function readStudentList(
  db: Database,
  limit: RowLimit,
  params: StudentListParams,
  today: string,
  sanctionsOf: SanctionsOf,
): Promise<StudentListReads> {
  const { filters } = params;
  const [cohortYears, programs, period, scored] = await Promise.all([
    listCohortYears(db, limit),
    listStudyPrograms(db),
    runningPeriodNow(),
    scoreFilterOf(db, limit, filters, today),
  ]);
  // The angkatan of the rows the account sees are enough: every filter
  // finds within those rows only.
  const cohorts = { dorms: period === null ? null : today, scored };
  const [list, counts] = await Promise.all([
    listStudents(db, limit, filters, params.page, cohorts),
    countChoices(db, limit, filters, cohorts),
  ]);
  const ids = list.students.map((student) => student.id);
  const [scores, sanctions] = await Promise.all([
    readListScores(db, limit, ids, today),
    sanctionsOf(ids),
  ]);
  return { cohortYears, programs, list, counts, scores, sanctions };
}
