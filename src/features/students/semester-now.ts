import type { AcademicPeriod } from "@/academic-periods/academic-period";
import type { SemesterAndStage } from "@/academic-periods/entered-semester";
import type { students } from "@/db/schema";

type Student = typeof students.$inferSelect;

/** The running period as the semester rule reads it, or null when none runs. */
export type RunningPeriod = Pick<AcademicPeriod, "startYear" | "term"> | null;

/**
 * The Semester and Tahapan a student is in now, or null for a Non aktif
 * student, who is in none. `student` holds them as read for today.
 */
export function semesterNow(
  student: Pick<Student, "status"> & SemesterAndStage,
): SemesterAndStage | null {
  if (student.status === "inactive") return null;
  return { semester: student.semester, stage: student.stage };
}
