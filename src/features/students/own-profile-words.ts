import type { SemesterAndStage } from "@/academic-periods/entered-semester";
import { stageName } from "@/academic-periods/stages";
import type { StudentFacts } from "./student-facts";

type ProfileHead = Pick<StudentFacts, "nim" | "studyProgram" | "status">;

/** Where the student is in their studies. */
function studyWords(
  status: ProfileHead["status"],
  place: SemesterAndStage | null,
): string {
  if (status !== "active" || place === null) return "Tidak aktif";
  const stage = stageName(place.stage).toLowerCase();
  return `Semester ${place.semester}, tahap ${stage}`;
}

/** The line under the student's name on Profil saya. */
export function ownProfileLine(
  student: ProfileHead,
  place: SemesterAndStage | null,
): string {
  const words = [student.nim, student.studyProgram];
  words.push(studyWords(student.status, place));
  return words.join(" · ");
}
