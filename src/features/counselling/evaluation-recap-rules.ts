import {
  EVALUATION_SCALE,
  EVALUATION_STATEMENTS,
  EVALUATIONS_SHOWN_FROM,
} from "./evaluation-statements";

/** One evaluation as the recap reads it: never whose, nor of which session. */
export interface RecapRow {
  scores: number[];
  suggestion: string;
}

/** What the recap shows of one statement. */
export interface StatementRecap {
  average: number;
  /** How many answered 1, 2, 3, 4 and 5, in that order. */
  counts: number[];
}

export interface Recap {
  /** How many evaluations were sent. */
  count: number;
  /** Null while there are too few to show without tracing one student. */
  shown: { statements: StatementRecap[]; suggestions: string[] } | null;
}

function statementRecap(rows: readonly RecapRow[], index: number) {
  const counts = EVALUATION_SCALE.map(() => 0);
  let total = 0;
  for (const row of rows) {
    const score = row.scores[index] ?? 0;
    total += score;
    counts[score - 1] = (counts[score - 1] ?? 0) + 1;
  }
  return { average: total / rows.length, counts };
}

/**
 * The recap of the evaluations of a semester: from 3 on, the average and
 * the count of each score of every statement, and Saran/Masukan in the
 * order of their words, so the list tells nothing of who sent which or
 * when.
 */
export function recapOf(rows: readonly RecapRow[]): Recap {
  const count = rows.length;
  if (count < EVALUATIONS_SHOWN_FROM) return { count, shown: null };
  const statements = EVALUATION_STATEMENTS.map((_, index) =>
    statementRecap(rows, index),
  );
  const suggestions = rows
    .map((row) => row.suggestion)
    .sort((one, other) => one.localeCompare(other, "id"));
  return { count, shown: { statements, suggestions } };
}

/**
 * The recap of one part of the semester's evaluations, such as those of
 * one Konselor, held back also while the rest of the semester has 1 or 2:
 * the recap of the whole less this part would show those few.
 */
export function recapOfPart(rows: readonly RecapRow[], rest: number): Recap {
  const recap = recapOf(rows);
  if (rest > 0 && rest < EVALUATIONS_SHOWN_FROM) {
    return { count: recap.count, shown: null };
  }
  return recap;
}
