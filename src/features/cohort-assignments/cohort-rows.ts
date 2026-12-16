import { STAGES } from "@/academic-periods/stages";
import type { AssignmentStatus } from "./assignment-steps";

/** How many students of a Tahapan wait for a group. */
export interface WaitingStage {
  stage: number;
  students: number;
}

/** What the list reads of the penetapan of a Tahapan in the running period. */
export interface AssignmentFacts {
  stage: number;
  status: AssignmentStatus;
  /** How many Aktif students its groups, as far as the account sees them, hold. */
  members: number;
}

/** One row of the "Tahapan" list. */
export interface ListedStage {
  /** 1 for Penanaman to 4 for Pematangan. */
  stage: number;
  /** The students the penetapan is about, among those the account may see. */
  students: number;
  /** Null for a Tahapan whose groups are not formed yet in the period. */
  status: AssignmentStatus | null;
}

function waitingIn(waiting: WaitingStage[], stage: number): number {
  const found = waiting.find((one) => one.stage === stage);
  return found?.students ?? 0;
}

/**
 * The row of one Tahapan. A fixed penetapan counts the members of its
 * groups; any other, and a Tahapan without one, counts the students who
 * still wait for a group.
 */
function rowOf(
  stage: number,
  waiting: WaitingStage[],
  facts: AssignmentFacts | undefined,
): ListedStage {
  if (facts?.status === "fixed") {
    return { stage, students: facts.members, status: "fixed" };
  }
  const students = waitingIn(waiting, stage);
  return { stage, students, status: facts?.status ?? null };
}

/**
 * The "Tahapan" list: the four Tahapan from Penanaman to Pematangan, each
 * with its penetapan of the running period, if any. For an account held
 * to its study programs the numbers given are already those of its
 * programs.
 */
export function stageRows(
  waiting: WaitingStage[],
  assignments: AssignmentFacts[],
): ListedStage[] {
  return STAGES.map((_, place) => {
    const stage = place + 1;
    const facts = assignments.find((one) => one.stage === stage);
    return rowOf(stage, waiting, facts);
  });
}

/**
 * The Tahapan the tab shows: the one asked for, or else the first of the
 * list.
 */
export function chosenStage(
  rows: ListedStage[],
  askedStage: number | null,
): ListedStage | null {
  const asked = rows.find((row) => row.stage === askedStage);
  return asked ?? rows[0] ?? null;
}
