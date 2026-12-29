import type { SemesterAndStage } from "@/academic-periods/entered-semester";
import { stageName } from "@/academic-periods/stages";
import type { students } from "@/db/schema";

type Status = (typeof students.$inferSelect)["status"];

const BETWEEN = " · ";

/**
 * What a row of the list says under the angkatan: the semester and the
 * tahap of a student in one, then the kelas when one is kept.
 */
export function rowSemesterWords(
  place: SemesterAndStage | null,
  className: string | null,
): string {
  const words: string[] = [];
  if (place !== null) {
    words.push(`Smt ${place.semester}`, stageName(place.stage));
  }
  if (className) words.push(className);
  return words.join(BETWEEN);
}

/**
 * What the detail says for "Semester · tahap". The tingkat has the number
 * of the tahap. A Non aktif student is in no semester.
 */
export function detailSemesterWords(
  status: Status,
  place: SemesterAndStage | null,
): string {
  if (status === "inactive" || place === null) return "Tidak aktif";
  const stage = `Tahap ${stageName(place.stage)} (tingkat ${place.stage})`;
  return `Semester ${place.semester}${BETWEEN}${stage}`;
}
