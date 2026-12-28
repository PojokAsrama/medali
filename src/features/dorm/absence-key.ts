/*
 * One absence is counted once: a violation of the same student, type and
 * day is taken for the same one, whether it came from "Usulan otomatis",
 * the form or a BAM file.
 */
export function absenceKey(
  studentId: string,
  typeId: string,
  day: string,
): string {
  return `${studentId}/${typeId}/${day}`;
}
