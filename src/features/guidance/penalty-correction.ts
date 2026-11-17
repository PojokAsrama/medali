import type {
  PenaltyCategory,
  PenaltyLevel,
} from "@/discipline-penalties/penalty-kinds";
import type { Parsed } from "@/parsed";
import type { FormState } from "@/ui/form-message";
import type { PenaltyCorrection, PenaltyStatus } from "./penalty-ids";

/*
 * What "Ubah" of a discipline penalty reads and answers. Read by the
 * screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** A penalty as "Ubah" shows it: what stays fixed, and what may change. */
export interface CorrectablePenalty extends PenaltyCorrection {
  id: string;
  studentId: string;
  /** The student's name, shown but fixed. */
  name: string;
  category: PenaltyCategory;
  level: PenaltyLevel;
  status: PenaltyStatus;
  /** The day on campus the penalty was recorded: Tanggal pelanggaran may not come after it. */
  recordedOn: string;
  /** Whether the student has an Instansi asal now, for Lokasi kerja sosial. */
  hasAgency: boolean;
  version: number;
}

/**
 * What a correction answers: the penalty as kept, or why it was refused.
 * Refused because someone changed the penalty since it was shown, it
 * also gives the penalty as it is now.
 */
export type CorrectionOutcome =
  | Parsed<CorrectablePenalty>
  | { ok: false; error: string; current: CorrectablePenalty };

/** What a correction tells the form it was sent from. */
export interface CorrectionState extends FormState {
  /** The penalty as it is now, when someone changed it first; null otherwise. */
  current: CorrectablePenalty | null;
}
