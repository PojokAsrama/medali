import type { fixedCharacterGrades } from "@/db/schema";
import type { CharacterGrade, PartScores } from "./character-grade";
import type { GradeRow } from "./grade-list";

/** A student's grade as a closing keeps it, without the closing it belongs to. */
export type FixedGradeValues = Omit<
  typeof fixedCharacterGrades.$inferInsert,
  "closingId"
>;

/** How many students a closing keeps, how many grades are complete, and how many are not. */
export interface ClosingCounts {
  students: number;
  complete: number;
  incomplete: number;
}

type GradeValues = Pick<
  FixedGradeValues,
  "final" | "letter" | "passes" | "limitedFrom"
>;

const NO_GRADE: GradeValues = {
  final: null,
  letter: null,
  passes: null,
  limitedFrom: null,
};

function gradeValuesOf(grade: CharacterGrade): GradeValues {
  if (!grade.complete) return NO_GRADE;
  return {
    final: grade.final,
    letter: grade.letter,
    passes: grade.passes,
    limitedFrom: grade.limitedFrom ?? null,
  };
}

/** A row of the grade list as a closing keeps it, every part as it was shown. */
export function fixedGradeOf(row: GradeRow): FixedGradeValues {
  return {
    studentId: row.student.id,
    attendance: row.attendance.percent,
    attended: row.attendance.attended,
    counted: row.attendance.counted,
    mentoring: row.mentoring,
    siku: row.siku.score,
    sikuAdjusted: row.siku.adjusted,
    sikuNote: row.siku.note,
    skpm: row.skpm,
    ...gradeValuesOf(row.grade),
    limited: row.limited,
  };
}

/** The four parts of an uploaded grade: SIKU is never missing. */
export type UploadedParts = PartScores & { siku: number };

/**
 * A grade as an upload of historical grades keeps it: the file's parts,
 * with Nilai akhir, Huruf and pass. The file holds no count of
 * activities, no Keterangan of SIKU and no limit of a penalty, so none is
 * kept.
 */
export function uploadedGradeOf(
  studentId: string,
  parts: UploadedParts,
  grade: CharacterGrade,
): FixedGradeValues {
  return {
    studentId,
    attendance: parts.attendance,
    attended: 0,
    counted: 0,
    mentoring: parts.mentoring,
    siku: parts.siku,
    sikuAdjusted: false,
    sikuNote: "",
    skpm: parts.skpm,
    ...gradeValuesOf(grade),
    limited: false,
  };
}

/** How many grades a closing keeps, how many have Nilai akhir, and how many do not. */
export function fixedCounts(
  grades: readonly FixedGradeValues[],
): ClosingCounts {
  let complete = 0;
  for (const grade of grades) {
    if (grade.final !== null && grade.final !== undefined) complete += 1;
  }
  return {
    students: grades.length,
    complete,
    incomplete: grades.length - complete,
  };
}

export function closingCounts(rows: readonly GradeRow[]): ClosingCounts {
  return fixedCounts(rows.map(fixedGradeOf));
}
