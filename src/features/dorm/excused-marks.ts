import { inArray, type SQL, sql } from "drizzle-orm";
import { dormAttendanceMarks } from "@/db/schema";
import { EXCUSED_REASONS } from "./floor-choices";

/** The marks of Haid or Mandi wajib, which count as Izin. */
export const IS_EXCUSED: SQL = inArray(dormAttendanceMarks.reason, [
  ...EXCUSED_REASONS,
]);

/** The marks that count as Hadir or Tidak hadir: all but Haid and Mandi wajib. */
export const NOT_EXCUSED: SQL = sql`(${dormAttendanceMarks.reason} is null or not (${IS_EXCUSED}))`;
