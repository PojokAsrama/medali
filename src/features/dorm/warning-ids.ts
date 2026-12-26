/*
 * The fixed values of the calls and warning letters (Surat Peringatan,
 * SP) of the dorm. Read by the table definitions and by the screen parts
 * in the browser, so nothing here may take from the database code.
 */

/** SP 1, SP 2 and SP 3, which come one after the other in a semester. */
export const WARNING_LEVELS = [1, 2, 3] as const;

export type WarningLevel = (typeof WARNING_LEVELS)[number];

/**
 * The SP that comes with the proposal of a discipline punishment. An
 * SP 2 issued before there was an SP 3 came with one too, and keeps it.
 */
export const PROPOSAL_LEVEL: WarningLevel = 3;

/** A level as the database keeps it, which holds only these. */
export function warningLevelOf(kept: number): WarningLevel {
  const level = WARNING_LEVELS.find((each) => each === kept);
  if (level === undefined) throw new Error(`There is no SP ${kept}.`);
  return level;
}

/**
 * How many points of counted violations of a semester in all call a
 * resident for each SP, by the BAM handbook of 2026/2027: where the zone
 * of that SP starts.
 */
export const SP_POINTS: Record<WarningLevel, number> = {
  1: 31,
  2: 46,
  3: 61,
};

/** How many rejected clarifications of a semester in all call a resident for each SP. */
export const SP_REJECTIONS: Record<WarningLevel, number> = {
  1: 1,
  2: 2,
  3: 3,
};

/** When and where a resident is called to explain. */
export interface CallSchedule {
  day: string;
  /** As 16:00. */
  time: string;
  place: string;
}

/**
 * What a line of the log of a call and its SP records; "handled" is
 * Kepala Unit marking the proposal of an SP Diproses.
 */
export const WARNING_CHANGE_ACTIONS = [
  "scheduled",
  "issued",
  "handled",
] as const;

export type WarningChangeAction = (typeof WARNING_CHANGE_ACTIONS)[number];

/** How long Tempat is, without spaces around it. */
export const PLACE_MIN_LENGTH = 3;
export const PLACE_MAX_LENGTH = 100;

/** How long Hasil klarifikasi is, without spaces around it. */
export const RESULT_MIN_LENGTH = 10;
export const RESULT_MAX_LENGTH = 1000;

/** The most letters "Catatan pengajuan hukuman disiplin ke Kepala UPK" holds. */
export const PROPOSAL_NOTE_MAX_LENGTH = 1000;

/**
 * Where the proposal of an SP stands: Diajukan to Kepala Unit, or
 * Diproses once Kepala Unit handled it.
 */
export type ProposalStatus = "proposed" | "handled";

/** How long "Catatan tindak lanjut" of Kepala Unit is, without spaces around it. */
export const HANDLING_NOTE_MIN_LENGTH = 5;
export const HANDLING_NOTE_MAX_LENGTH = 1000;

/** How many days after today a call may be scheduled at most. */
export const CALL_DAYS_AHEAD_MAX = 30;

/** Where and when the form offers the call to start with, as in the prototype. */
export const DEFAULT_CALL_PLACE = "Kantor Pengelola Asrama";
export const DEFAULT_CALL_TIME = "16:00";

/** How many rows one page of the calls and of the clarifications panel shows. */
export const WARNINGS_PAGE_SIZE = 20;
