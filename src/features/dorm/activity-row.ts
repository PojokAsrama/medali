import type { Religion } from "@/religions";
import {
  type ActivityCategory,
  type ActivityPattern,
  type Audience,
  ONE_OFF,
  type Organiser,
  type OtherHours,
  type RundownLine,
} from "./activity-ids";
import type { DayChange } from "./day-change";

/*
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code: that would send it to the browser with them.
 */

/**
 * A dorm activity as one of its versions holds it, with the days that
 * version is shown for and the days off of the activity.
 */
export interface ActivityRow {
  id: string;
  /** Told from the last change of the activity: see `versionOf`. */
  version: string;
  /** The first and last day shown with these values; null for no limit. */
  shownFrom: string | null;
  shownUntil: string | null;
  /** The first day a removed activity no longer takes place. */
  removedFrom: string | null;
  name: string;
  category: ActivityCategory;
  location: string;
  pattern: ActivityPattern;
  weekdays: number[];
  monthDay: number | null;
  /** Berlaku mulai, or the date of a one-off activity. */
  startsOn: string;
  endsOn: string | null;
  /** The hour and minute, such as 05:30. */
  startTime: string;
  endTime: string;
  /** "Jam lain pada hari tertentu"; empty for none. */
  otherHours: OtherHours[];
  organiser: Organiser;
  organiserName: string;
  audience: Audience;
  /** "Agama peserta"; empty for Semua agama. */
  religions: Religion[];
  /** "Prodi peserta", with the names in the same order; empty for Semua prodi. */
  studyProgramIds: number[];
  studyProgramNames: string[];
  isRequired: boolean;
  /** "Presensi oleh komandan lantai": counted by floor, see `isFilledByKerohanian`. */
  byFloorCommanders: boolean;
  /** "Boleh Haid" and "Boleh Mandi wajib". */
  allowsMenstruation: boolean;
  allowsGhusl: boolean;
  /** "Pelanggaran bila telat" and "... bila tidak hadir"; null for "Tidak ada". */
  lateTypeId: string | null;
  absentTypeId: string | null;
  rundown: RundownLine[];
  daysOff: string[];
  /** What schedule messages change on single dates; none when left out. */
  dayChanges?: DayChange[];
}

/**
 * Whether BAM - Kerohanian fills the attendance of an activity by floor,
 * and not the floor commanders: one of Kategori Ibadah with "Presensi
 * oleh komandan lantai".
 */
export function isFilledByKerohanian(
  activity: Pick<ActivityRow, "category" | "byFloorCommanders">,
): boolean {
  return activity.category === "worship" && activity.byFloorCommanders;
}

/**
 * Whether Konsumsi fills the attendance of an activity by floor: one of
 * Kategori Makan with "Presensi oleh komandan lantai".
 */
export function isFilledByKonsumsi(
  activity: Pick<ActivityRow, "category" | "byFloorCommanders">,
): boolean {
  return activity.category === "meal" && activity.byFloorCommanders;
}

/** Whether the floor commanders are the ones who fill it by floor. */
export function isFilledByCommanders(
  activity: Pick<ActivityRow, "category" | "byFloorCommanders">,
): boolean {
  return (
    activity.byFloorCommanders &&
    !isFilledByKerohanian(activity) &&
    !isFilledByKonsumsi(activity)
  );
}

/** Whether an activity repeats (rutin), or takes place once (non rutin). */
export function isRoutine(activity: Pick<ActivityRow, "pattern">): boolean {
  return activity.pattern !== ONE_OFF;
}

/**
 * Whether a row is what its activity holds now: its newest version, of an
 * activity that is not removed. Only such a row can be changed.
 */
export function isCurrent(
  row: Pick<ActivityRow, "shownUntil" | "removedFrom">,
): boolean {
  return row.shownUntil === null && row.removedFrom === null;
}

/**
 * Whether "Ubah" and "Hapus kegiatan" are offered for a row: it is what
 * its activity holds now, and a one-off activity is today or later. A
 * one-off activity of a day gone by stays as it was held.
 */
export function mayChange(
  row: Pick<ActivityRow, "shownUntil" | "removedFrom" | "pattern" | "startsOn">,
  today: string,
): boolean {
  if (!isCurrent(row)) return false;
  return isRoutine(row) || row.startsOn >= today;
}

/**
 * Whether "Tiada kegiatan" is offered for a row of a day: the activity
 * repeats and is not removed. A day gone by can be marked too, as in the
 * prototype: it says the activity did not take place then.
 */
export function mayMarkDayOff(
  row: Pick<ActivityRow, "removedFrom" | "pattern">,
): boolean {
  return isRoutine(row) && row.removedFrom === null;
}
