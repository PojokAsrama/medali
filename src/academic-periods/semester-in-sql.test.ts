// Sample Tahun akademik of this file: 7700 to 7702.
// Sample NIMs of this file: 9977700000 to 9977700199.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { academicPeriods, students, studyPrograms } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { placeOn } from "./entered-semester";
import { semesterInSql, stageInSql } from "./semester-in-sql";

const inTestDatabase = withTestDatabase();

const PERIODS = [
  {
    startYear: 7700,
    term: "odd",
    startsOn: "7700-08-01",
    endsOn: "7701-01-31",
  },
  {
    startYear: 7700,
    term: "even",
    startsOn: "7701-02-01",
    endsOn: "7701-07-31",
  },
  {
    startYear: 7701,
    term: "odd",
    startsOn: "7701-08-01",
    endsOn: "7702-01-31",
  },
  {
    startYear: 7701,
    term: "even",
    startsOn: "7702-02-01",
    endsOn: "7702-07-31",
  },
  {
    startYear: 7702,
    term: "odd",
    startsOn: "7702-08-01",
    endsOn: "7703-01-31",
  },
] as const;

const DAYS = ["7700-10-12", "7701-02-01", "7701-09-01", "7702-10-12"];
const STATUSES = ["active", "on_leave", "inactive"] as const;

/** Every pair of Semester and Tahapan, first or second in it. */
function enteredPairs() {
  const pairs: { semester: number; stage: number; semesterInStage: number }[] =
    [];
  for (let semester = 1; semester <= 8; semester++) {
    for (let stage = 1; stage <= 4; stage++) {
      for (const semesterInStage of [1, 2]) {
        pairs.push({ semester, stage, semesterInStage });
      }
    }
  }
  return pairs;
}

describe("semesterInSql and stageInSql", () => {
  it("give the same Semester and Tahapan as placeOn, for every pair, status and day", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values([...PERIODS]);
      const [program] = await db
        .insert(studyPrograms)
        .values({ name: "Prodi Uji Semester", code: "PUSMT" })
        .returning();
      if (!program) throw new Error("The study program was not added.");
      const rows = enteredPairs().flatMap((pair, place) =>
        STATUSES.map((status, statusPlace) => ({
          ...pair,
          status,
          nim: `99777${String(place * 3 + statusPlace).padStart(5, "0")}`,
          name: "Semester Uji",
          studyProgramId: program.id,
          entryPath: "regular" as const,
          sex: "female" as const,
          cohortYear: 7700,
          semesterSetOn: "7700-09-01",
        })),
      );
      await db.insert(students).values(rows);
      const starts = PERIODS.map((period) => period.startsOn);

      for (const day of DAYS) {
        const found = await db
          .select({
            student: students,
            semester: semesterInSql(day),
            stage: stageInSql(day),
          })
          .from(students)
          .where(eq(students.studyProgramId, program.id));
        expect(found).toHaveLength(rows.length);
        for (const { student, semester, stage } of found) {
          const isActive = student.status === "active";
          const expected = placeOn(student, isActive, starts, day);
          expect({ semester, stage }).toEqual({
            semester: expected.semester,
            stage: expected.stage,
          });
        }
      }
    });
  });
});
