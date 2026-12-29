import type { FormState } from "@/ui/form-message";
import type { LeaveReviewer, SpecialReason } from "./leave-ids";
import type { LeaveRow } from "./leave-row";
import { fitsKind, startPassedWords } from "./leave-rules";
import { KIND_SHORT_WORDS } from "./leave-words";
import type { DepartureCard, ReportCard } from "./return-card";
import type { Timeliness } from "./return-rules";

/*
 * A leave request as its card shows it to staff. Read by the screen
 * parts in the browser, so nothing here may take from the database code.
 */

/** Who decided a request and what they noted. */
export interface DecisionWords {
  by: string;
  note: string;
}

/** A recommendation of BAM - KI or BAM - Kesehatan as a card says it. */
export interface RecommendationWords {
  reviewer: LeaveReviewer;
  by: string;
  /** When, such as 14 Okt 2026, 16.20. */
  at: string;
  note: string;
}

/** One "Perpanjang jam kembali" as a card says it. */
export interface ExtensionWords {
  id: string;
  /** The return time before and the new one, such as 14 Okt 2026, 16.20. */
  from: string;
  to: string;
  by: string;
  /** When it was extended. */
  at: string;
  reason: string;
}

export interface LeaveCard extends LeaveRow {
  /** The return time as a time on campus, such as 2026-10-14T16:00. */
  endsAt: string;
  /** The latest return time one extension may give, as a time on campus. */
  extendsUntil: string;
  /** Its extensions, the first first. */
  extensions: ExtensionWords[];
  studentId: string;
  name: string;
  nim: string;
  /** Where the student lives today, such as Asrama Dana Rakca, kamar 101. */
  room: string;
  /** Who approved or rejected it; null while it waits or once cancelled. */
  decision: DecisionWords | null;
  /** What Pengelola Asrama should look at before deciding. */
  warnings: string[];
  /** The report of leaving the dorm, or null while there is none. */
  departure: DepartureCard | null;
  /** The latest report of a return, or null while there is none. */
  report: ReportCard | null;
  /** Whether the resident is out on it now, with no report that waits. */
  isOut: boolean;
  /** Whether its return is late: out past the return time, or reported or back after it. */
  isLate: boolean;
  /** The actual return of leave that is Selesai; null before it. */
  returned: ReturnWords | null;
  /** Jenis keperluan of Izin khusus; null for the other kinds. */
  specialReason: SpecialReason | null;
  /** Its recommendations, the first first. */
  recommendations: RecommendationWords[];
}

/** What "Perpanjang jam kembali" answers the screen: once kept, the card as it is now. */
export interface ExtendAnswer extends FormState {
  card: LeaveCard | null;
}

/** The actual return of a leave as its card says it. */
export interface ReturnWords {
  /** When, such as 14 Okt 2026, 16.20. */
  at: string;
  timeliness: Timeliness;
  /** Who recorded it directly; null when a report was validated. */
  recordedBy: string | null;
  /** "Catatan: …" of Pengelola Asrama; null for leave closed before notes. */
  note: string | null;
}

/**
 * The warnings on a request that waits, at a moment: its start has
 * passed, or its length does not fit its kind. A decided or cancelled
 * request has none.
 */
export function warningsOf(
  leave: {
    kind: LeaveRow["kind"];
    status: LeaveRow["status"];
    start: Date;
    end: Date;
  },
  now: Date,
): string[] {
  if (leave.status !== "submitted") return [];
  const warnings: string[] = [];
  if (leave.start < now) warnings.push(startPassedWords(leave.kind));
  if (!fitsKind(leave)) {
    const kind = KIND_SHORT_WORDS[leave.kind].toLowerCase();
    warnings.push(`Durasi tidak sesuai ketentuan izin ${kind}.`);
  }
  return warnings;
}
