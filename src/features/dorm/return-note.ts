import type { Parsed } from "@/parsed";
import { lettersIn } from "@/ui/letters-in";

/*
 * The note Pengelola Asrama adds when a leave is closed as returned.
 * Read by the table definitions and by the screen parts in the browser,
 * so nothing here may take from the database code.
 */

/** The choices of the note, in the order the list offers them. */
export const RETURN_NOTE_CHOICES = [
  "on_time",
  "late",
  "not_left",
  "other",
] as const;

export type ReturnNoteChoice = (typeof RETURN_NOTE_CHOICES)[number];

export const RETURN_NOTE_WORDS: Record<ReturnNoteChoice, string> = {
  on_time: "Kembali tepat waktu",
  late: "Terlambat kembali",
  not_left: "Tidak jadi keluar",
  other: "Lainnya",
};

/** The most letters the words of Lainnya hold. */
export const RETURN_NOTE_MAX_LENGTH = 200;

/** A note as it is kept: its choice, and the words only of Lainnya. */
export interface ReturnNote {
  choice: ReturnNoteChoice;
  text: string;
}

export const NOTE_NEEDED = {
  ok: false,
  error: "Pilih catatan.",
} as const;

const NOTE_TEXT_NEEDED = {
  ok: false,
  error: "Isi catatan untuk Lainnya.",
} as const;

const NOTE_TEXT_TOO_LONG = {
  ok: false,
  error: `Catatan Lainnya paling banyak ${RETURN_NOTE_MAX_LENGTH} huruf.`,
} as const;

function isChoice(sent: string): sent is ReturnNoteChoice {
  return (RETURN_NOTE_CHOICES as readonly string[]).includes(sent);
}

/**
 * The note from what was sent: a choice that is one of the list, and for
 * Lainnya words of at most 200 letters. Words sent beside any other
 * choice are dropped.
 */
export function returnNoteOf(choice: string, text: string): Parsed<ReturnNote> {
  if (!isChoice(choice)) return NOTE_NEEDED;
  if (choice !== "other") return { ok: true, value: { choice, text: "" } };
  const words = text.trim();
  if (words === "") return NOTE_TEXT_NEEDED;
  if (lettersIn(words) > RETURN_NOTE_MAX_LENGTH) return NOTE_TEXT_TOO_LONG;
  return { ok: true, value: { choice, text: words } };
}

/** "Catatan: …" of a leave card; null for a leave closed before notes. */
export function returnNoteLine(
  choice: ReturnNoteChoice | null,
  text: string,
): string | null {
  if (choice === null) return null;
  return `Catatan: ${choice === "other" ? text : RETURN_NOTE_WORDS[choice]}`;
}
