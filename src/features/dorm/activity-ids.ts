import { DORM_IDS } from "@/dorms/dorms";

/** The Kategori of a dorm activity, in the order the form offers them. */
export const ACTIVITY_CATEGORIES = [
  "roll_call",
  "worship",
  "sport",
  "cleaning",
  "character_building",
  "study_together",
  "arts_and_culture",
  "other",
] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

/** How a repeating activity (rutin) repeats. */
export const ROUTINE_PATTERNS = ["daily", "weekly", "monthly"] as const;

export type RoutinePattern = (typeof ROUTINE_PATTERNS)[number];

/** A one-off activity (non rutin) takes place once, on its date. */
export const ONE_OFF = "once";

export const ACTIVITY_PATTERNS = [ONE_OFF, ...ROUTINE_PATTERNS] as const;

export type ActivityPattern = (typeof ACTIVITY_PATTERNS)[number];

/** Who is the penanggung jawab of an activity. */
export const ORGANISERS = ["upk", "coach", "bam"] as const;

export type Organiser = (typeof ORGANISERS)[number];

/** The Peserta of the residents of both Dana Rakca and Cipta Bakti. */
export const TWO_DORMS = "dana_rakca_and_cipta_bakti";

/**
 * The Peserta of an activity: every resident, the men, the women, the
 * residents of one dorm, or those of Dana Rakca and Cipta Bakti.
 */
export const AUDIENCES = [
  "all",
  "men",
  "women",
  ...DORM_IDS,
  TWO_DORMS,
] as const;

export type Audience = (typeof AUDIENCES)[number];

/**
 * The religions an activity may be for ("Agama peserta"), in the order
 * the form offers them: those a student's Agama is kept as.
 */
export const RELIGIONS = [
  "islam",
  "protestant",
  "catholic",
  "hindu",
  "buddhist",
  "confucian",
] as const;

export type Religion = (typeof RELIGIONS)[number];

/** Who an activity is for, as its version keeps it. */
export interface Reach {
  audience: Audience;
  /** Empty for Semua agama. */
  religions: readonly Religion[];
  /** Empty for Semua prodi. */
  studyProgramIds: readonly number[];
  /** "Presensi oleh komandan lantai". */
  byFloorCommanders: boolean;
}

/** One line of Rincian kegiatan: a time as it was typed, and what happens. */
export interface RundownLine {
  time: string;
  activity: string;
}

/**
 * "Jam lain pada hari tertentu": other hours of a daily or weekly
 * activity on the days of the week given, 0 for Minggu to 6 for Sabtu,
 * each an hour and minute such as 07:30.
 */
export interface OtherHours {
  weekdays: number[];
  startTime: string;
  endTime: string;
}

/** The last date of a month an activity may repeat on: every month has it. */
export const LAST_MONTH_DAY = 28;
