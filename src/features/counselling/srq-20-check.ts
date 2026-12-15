import type { Parsed } from "@/parsed";
import {
  FILL_SRQ_NOTE,
  SRQ_NOTE_TOO_LONG,
  srqUnanswered,
} from "./schedule-words";
import {
  SRQ_COUNT,
  SRQ_NO,
  SRQ_NOTE_CHARS_MAX,
  SRQ_NOTE_WORDS_MAX,
  SRQ_YES,
  wordCount,
} from "./srq-20";

/** The screening as it is kept with a registration. */
export interface CheckedSrq {
  /** One letter for each question, in order: Y for Ya, N for Tidak. */
  srqAnswers: string;
  /** "Keterangan lebih lanjut yang ingin disampaikan", trimmed. */
  srqNote: string;
}

/** The letter kept for an answer sent as "yes" or "no", or null for another. */
function letterOf(sent: unknown): string | null {
  if (sent === "yes") return SRQ_YES;
  if (sent === "no") return SRQ_NO;
  return null;
}

/** The 20 answers as letters, or the number of the first one missing. */
function lettersOf(sent: unknown): Parsed<string> {
  const answers = Array.isArray(sent) ? sent : [];
  let letters = "";
  for (let number = 1; number <= SRQ_COUNT; number++) {
    const letter = letterOf(answers[number - 1]);
    if (letter === null) return { ok: false, error: srqUnanswered(number) };
    letters += letter;
  }
  if (answers.length !== SRQ_COUNT) {
    return { ok: false, error: srqUnanswered(SRQ_COUNT) };
  }
  return { ok: true, value: letters };
}

/**
 * "Skrining Kondisimu (SRQ-20)": every question answered Ya or Tidak,
 * then a Keterangan of at most 500 words. Nothing sent is trusted.
 */
export function checkSrqScreening(
  sentAnswers: unknown,
  sentNote: unknown,
): Parsed<CheckedSrq> {
  const letters = lettersOf(sentAnswers);
  if (!letters.ok) return letters;
  const note = typeof sentNote === "string" ? sentNote.trim() : "";
  if (note === "") return { ok: false, error: FILL_SRQ_NOTE };
  if (
    wordCount(note) > SRQ_NOTE_WORDS_MAX ||
    note.length > SRQ_NOTE_CHARS_MAX
  ) {
    return { ok: false, error: SRQ_NOTE_TOO_LONG };
  }
  return { ok: true, value: { srqAnswers: letters.value, srqNote: note } };
}
