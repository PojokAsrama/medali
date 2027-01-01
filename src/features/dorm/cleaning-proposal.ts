import type { ProofHours } from "./cleaning-proof-hours";
import { proofTimeliness } from "./cleaning-proof-rules";
import type { ByMark, ProposedMark } from "./violation-proposal";

/*
 * Who of a room is proposed for a violation of a day of cleaning, and
 * why. Nothing here may take from the database code.
 */

/** The codes of the types of "Jenis pelanggaran" that cleaning proposes. */
export const CLEANING_TYPE_CODES: Record<ProposedMark, string> = {
  late: "t_bersih",
  absent: "r_bersih",
};

/** The type cleaning proposes for a mark, or null for one that is off. */
export type CleaningTypes<T> = ByMark<T>;

/** What a resident missed of the cleaning of their room. */
export type CleaningMiss = "not_sent" | "not_ticked" | "late";

export const MISS_MARKS: Record<CleaningMiss, ProposedMark> = {
  not_sent: "absent",
  not_ticked: "absent",
  late: "late",
};

export const MISS_WORDS: Record<CleaningMiss, string> = {
  not_sent: "Bukti tidak dikirim",
  not_ticked: "Tidak dicentang ikut",
  late: "Bukti terlambat",
};

/** A photo after: when it came, and who was ticked on it. */
export interface AfterPhoto {
  sentAt: Date;
  ticked: ReadonlySet<string>;
}

/** A duty of a room on a day whose sending has closed. */
export interface ClosedDuty {
  id: string;
  hours: ProofHours;
  /** Its photo after, or null when none was sent. */
  after: AfterPhoto | null;
  /** Whether BAM judged it before sending closed, which ends sending. */
  isJudgedEarly: boolean;
}

/**
 * What a resident missed of the duties of their room on one day, with the
 * duty it is about, or null for nothing. One answer at most for a day: a
 * duty without a photo after counts first, then not being ticked on any,
 * then a late photo they are ticked on. Of a duty judged before sending
 * closed only a late photo counts: nobody could send or tick any more.
 */
export function missOf<D extends ClosedDuty>(
  studentId: string,
  duties: readonly D[],
): { duty: D; miss: CleaningMiss } | null {
  const [first] = duties;
  if (first === undefined) return null;
  const unsent = duties.find(
    ({ after, isJudgedEarly }) => after === null && !isJudgedEarly,
  );
  if (unsent) return { duty: unsent, miss: "not_sent" };
  const joined = duties.filter((duty) => duty.after?.ticked.has(studentId));
  if (joined.length === 0) {
    if (duties.some((duty) => duty.isJudgedEarly)) return null;
    return { duty: first, miss: "not_ticked" };
  }
  const late = joined.find(
    ({ after, hours }) =>
      after !== null && proofTimeliness(after.sentAt, hours) === "late",
  );
  return late ? { duty: late, miss: "late" } : null;
}
