import { and, eq, type SQL } from "drizzle-orm";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { countGroups, type GroupedCounts } from "./grouped-choice-counts";
import type { CategoryField } from "./labels";
import type { ListCohorts } from "./list-cohorts";
import { countWhere } from "./student-conditions";
import { found, ofDormChoice } from "./student-list";
import {
  type DormChoice,
  type EntryPath,
  NO_DORM,
  type StudentListFilters,
} from "./student-list-address";

/** How many students each choice of the top bar holds. */
export interface ChoiceCounts extends GroupedCounts {
  entryPaths: Record<EntryPath, number>;
  categories: Record<CategoryField, number>;
  /** By the dorm, and by `NO_DORM`. */
  dorms: Record<DormChoice, number>;
}

type MarkCounts = Pick<ChoiceCounts, "entryPaths" | "categories" | "dorms">;

function countIn(others: SQL | undefined, choice: SQL): SQL<number> {
  return countWhere(and(others, choice) ?? choice);
}

/**
 * How many students each jalur, kategori and asrama holds, in one
 * question to the database. Each is counted with every other filter
 * applied and without its own.
 */
async function countMarks(
  db: Database,
  limit: RowLimit,
  filters: StudentListFilters,
  cohorts: ListCohorts,
): Promise<MarkCounts> {
  const paths = found(limit, { ...filters, entryPath: null }, cohorts);
  const kinds = found(limit, { ...filters, category: null }, cohorts);
  const dorms = found(limit, { ...filters, dorm: null }, cohorts);
  const inDorm = (choice: DormChoice) =>
    countIn(dorms, ofDormChoice(choice, cohorts.dorms));
  const [counted] = await db
    .select({
      regular: countIn(paths, eq(students.entryPath, "regular")),
      transfer: countIn(paths, eq(students.entryPath, "transfer")),
      isAffirmation: countIn(kinds, eq(students.isAffirmation, true)),
      isSeedling: countIn(kinds, eq(students.isSeedling, true)),
      isInternational: countIn(kinds, eq(students.isInternational, true)),
      isBlended: countIn(kinds, eq(students.isBlended, true)),
      wismantara_putra: inDorm("wismantara_putra"),
      wismantara_putri: inDorm("wismantara_putri"),
      dana_rakca: inDorm("dana_rakca"),
      cipta_bakti: inDorm("cipta_bakti"),
      [NO_DORM]: inDorm(NO_DORM),
    })
    .from(students)
    .where(
      found(
        limit,
        { ...filters, entryPath: null, category: null, dorm: null },
        cohorts,
      ),
    );
  if (!counted)
    throw new Error("The jalur, kategori and asrama were not counted.");
  const {
    regular,
    transfer,
    isAffirmation,
    isSeedling,
    isInternational,
    isBlended,
    ...dormCounts
  } = counted;
  return {
    entryPaths: { regular, transfer },
    categories: { isAffirmation, isSeedling, isInternational, isBlended },
    dorms: dormCounts,
  };
}

/**
 * How many students an account may see under each choice of the top bar,
 * in two questions to the database. A choice is counted with every other
 * filter applied and without its own, so it says what choosing it would
 * find.
 */
export async function countChoices(
  db: Database,
  limit: RowLimit,
  filters: StudentListFilters,
  cohorts: ListCohorts,
): Promise<ChoiceCounts> {
  const [groups, marks] = await Promise.all([
    countGroups(db, limit, filters, cohorts),
    countMarks(db, limit, filters, cohorts),
  ]);
  return { ...groups, ...marks };
}
