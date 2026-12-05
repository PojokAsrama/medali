import { eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { semesterInSql, stageInSql } from "@/academic-periods/semester-in-sql";
import type { Database } from "@/db/connect";
import { students, studyPrograms } from "@/db/schema";

type Student = typeof students.$inferSelect;

/** What the student detail and Profil saya both show of one student. */
export interface StudentFacts {
  id: string;
  nim: string;
  name: string;
  status: Student["status"];
  isAffirmation: boolean;
  isSeedling: boolean;
  isInternational: boolean;
  isBlended: boolean;
  studyProgram: string;
  entryPath: Student["entryPath"];
  originAgency: string | null;
  cohortYear: number;
  className: string | null;
  province: string | null;
  /** Null for a student saved before Tempat lahir was asked. */
  birthPlace: string | null;
  sex: Student["sex"];
  /** The Semester the student is in on the day read. */
  semester: number;
  /** The Tahapan the student is in on the day read. */
  stage: number;
}

const factsOn = (day: string) => ({
  id: students.id,
  nim: students.nim,
  name: students.name,
  status: students.status,
  isAffirmation: students.isAffirmation,
  isSeedling: students.isSeedling,
  isInternational: students.isInternational,
  isBlended: students.isBlended,
  studyProgram: studyPrograms.name,
  entryPath: students.entryPath,
  originAgency: students.originAgency,
  cohortYear: students.cohortYear,
  className: students.className,
  province: students.province,
  birthPlace: students.birthPlace,
  sex: students.sex,
  semester: semesterInSql(day),
  stage: stageInSql(day),
});

/**
 * The read of those facts on a day, today when none is given, for the
 * caller to say which students.
 */
export function selectStudentFacts(db: Database, day: string = campusDay()) {
  return db
    .select(factsOn(day))
    .from(students)
    .innerJoin(studyPrograms, eq(studyPrograms.id, students.studyProgramId));
}
