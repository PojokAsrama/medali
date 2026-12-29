import type { Parsed } from "@/parsed";
import { REASON_MAX_LENGTH, REASON_MIN_LENGTH } from "./violation-ids";
import {
  TYPE_CODE_PATTERN,
  TYPE_POINTS_MAX,
  TYPE_POINTS_MIN,
  VIOLATION_FOLLOW_UPS,
  VIOLATION_LEVELS,
  type ViolationFollowUp,
  type ViolationLevel,
} from "./violation-type-ids";

/*
 * The checks of a type of "Jenis pelanggaran" as it is added or changed.
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

/** A type as the form sends it, every field as text. */
export interface SentViolationType {
  code: string;
  name: string;
  level: string;
  points: string;
  followUp: string;
}

export interface ViolationTypeInput {
  code: string;
  name: string;
  level: ViolationLevel;
  points: number;
  followUp: ViolationFollowUp;
}

export const NEEDS_TYPE_CODE =
  "Isi kode dengan 2 sampai 32 huruf kecil, angka atau garis bawah (_), misalnya r_apel.";
export const NEEDS_TYPE_NAME = `Isi nama jenis pelanggaran, minimal ${REASON_MIN_LENGTH} huruf.`;
export const TYPE_NAME_TOO_LONG = `Nama jenis pelanggaran paling banyak ${REASON_MAX_LENGTH} karakter.`;
export const NEEDS_LEVEL = "Pilih tingkat pelanggaran dari daftar.";
export const NEEDS_POINTS = `Isi poin dengan bilangan bulat ${TYPE_POINTS_MIN} sampai ${TYPE_POINTS_MAX}.`;
export const NEEDS_FOLLOW_UP = "Pilih tindak lanjut dari daftar.";

const WHOLE_NUMBER = /^\d{1,6}$/;
const CODE = new RegExp(TYPE_CODE_PATTERN);

function refused(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function pointsOf(sent: string): number | null {
  const typed = sent.trim();
  if (!WHOLE_NUMBER.test(typed)) return null;
  const points = Number(typed);
  if (points < TYPE_POINTS_MIN || points > TYPE_POINTS_MAX) return null;
  return points;
}

/**
 * Checks a type as sent. Its Kode is how a violation file names it.
 * Its name becomes the "Alasan pelanggaran" of a violation recorded with
 * it, so it holds what a reason holds.
 */
export function parseViolationType(
  sent: SentViolationType,
): Parsed<ViolationTypeInput> {
  const code = sent.code.trim();
  if (!CODE.test(code)) return refused(NEEDS_TYPE_CODE);
  const name = sent.name.trim();
  if (name.length < REASON_MIN_LENGTH) return refused(NEEDS_TYPE_NAME);
  if (name.length > REASON_MAX_LENGTH) return refused(TYPE_NAME_TOO_LONG);
  const level = VIOLATION_LEVELS.find((each) => each === sent.level);
  if (level === undefined) return refused(NEEDS_LEVEL);
  const points = pointsOf(sent.points);
  if (points === null) return refused(NEEDS_POINTS);
  const followUp = VIOLATION_FOLLOW_UPS.find((each) => each === sent.followUp);
  if (followUp === undefined) return refused(NEEDS_FOLLOW_UP);
  return { ok: true, value: { code, name, level, points, followUp } };
}
