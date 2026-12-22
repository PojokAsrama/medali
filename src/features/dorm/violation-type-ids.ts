/*
 * The fixed values of "Jenis pelanggaran", the list a dorm violation is
 * chosen from. Read by the table definitions and by the screen parts in
 * the browser, so nothing here may take from the database code.
 */

/** Tingkat: Terlambat, Ringan, Sedang or Berat, in that order. */
export const VIOLATION_LEVELS = ["late", "light", "medium", "heavy"] as const;

export type ViolationLevel = (typeof VIOLATION_LEVELS)[number];

/** Tindak lanjut: Binsik, TKS or UPK. */
export const VIOLATION_FOLLOW_UPS = ["binsik", "tks", "upk"] as const;

export type ViolationFollowUp = (typeof VIOLATION_FOLLOW_UPS)[number];

/** The fewest and the most points a type gives, in whole points. */
export const TYPE_POINTS_MIN = 1;
export const TYPE_POINTS_MAX = 1000;

/**
 * Kode: the code BAM vercel gives a type, by which a violation file names
 * it. Lowercase letters, digits and _, 2 to 32 of them, unique.
 */
export const TYPE_CODE_PATTERN = "^[a-z0-9_]{2,32}$";
export const TYPE_CODE_MAX_LENGTH = 32;

/**
 * What a line of the log of a type records: its adding, a change of its
 * name, level, points or follow-up, and its switching off and on again.
 */
export const TYPE_CHANGE_ACTIONS = [
  "added",
  "changed",
  "switched_off",
  "switched_on",
] as const;

export type TypeChangeAction = (typeof TYPE_CHANGE_ACTIONS)[number];

/** A type as a line of its log keeps it, before and after a change. */
export interface LoggedViolationType {
  /** Missing on the lines written before a type had a Kode. */
  code?: string;
  name: string;
  level: ViolationLevel;
  points: number;
  followUp: ViolationFollowUp;
  active: boolean;
}

export const LEVEL_WORDS: Record<ViolationLevel, string> = {
  late: "Terlambat",
  light: "Ringan",
  medium: "Sedang",
  heavy: "Berat",
};

export const FOLLOW_UP_WORDS: Record<ViolationFollowUp, string> = {
  binsik: "Binsik",
  tks: "TKS",
  upk: "UPK",
};
