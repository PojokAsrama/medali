import type { Parsed } from "@/parsed";
import {
  EVALUATION_HIGHEST,
  EVALUATION_LOWEST,
  EVALUATION_STATEMENTS,
  EVALUATION_SUGGESTION_CHARS_MAX,
  EVALUATION_SUGGESTION_WORDS_MAX,
} from "./evaluation-statements";
import {
  EVALUATION_NOT_READ,
  missingWords,
  SUGGESTION_TOO_LONG,
} from "./evaluation-words";
import { wordCount } from "./srq-20";

/** An evaluation as it is kept. */
export interface CheckedEvaluation {
  /** A score of 1 to 5 for each statement, in their order. */
  scores: number[];
  /** "Saran/Masukan", trimmed. */
  suggestion: string;
}

/** Whether a value sent for a statement is one of its scores. */
function isScore(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isInteger(value)) return false;
  return value >= EVALUATION_LOWEST && value <= EVALUATION_HIGHEST;
}

/** The statements, counted from 1, without a score. */
function unanswered(scores: readonly unknown[]): number[] {
  const missing: number[] = [];
  for (let index = 0; index < EVALUATION_STATEMENTS.length; index++) {
    if (!isScore(scores[index])) missing.push(index + 1);
  }
  return missing;
}

function isTooLong(suggestion: string): boolean {
  return (
    wordCount(suggestion) > EVALUATION_SUGGESTION_WORDS_MAX ||
    suggestion.length > EVALUATION_SUGGESTION_CHARS_MAX
  );
}

/**
 * "Kirim evaluasi": a score of 1 to 5 for each of the nine statements
 * and "Saran/Masukan" of at most 500 words. What was sent is not trusted.
 */
export function checkEvaluation(
  sentScores: unknown,
  sentSuggestion: unknown,
): Parsed<CheckedEvaluation> {
  const isList =
    Array.isArray(sentScores) &&
    sentScores.length <= EVALUATION_STATEMENTS.length;
  if (!isList) {
    return { ok: false, error: EVALUATION_NOT_READ };
  }
  const suggestion =
    typeof sentSuggestion === "string" ? sentSuggestion.trim() : "";
  const missing = unanswered(sentScores);
  if (missing.length > 0 || suggestion === "") {
    return { ok: false, error: missingWords(missing, suggestion === "") };
  }
  if (isTooLong(suggestion)) return { ok: false, error: SUGGESTION_TOO_LONG };
  return { ok: true, value: { scores: sentScores as number[], suggestion } };
}
