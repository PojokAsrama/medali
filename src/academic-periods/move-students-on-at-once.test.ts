// Sample Tahun akademik of this file: 7712 to 7712.
// Sample NIMs of this file: 9977720100 to 9977720199.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { academicPeriods, students, studyPrograms } from "@/db/schema";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { moveStudentsOn } from "./move-students-on";

/* The database is dropped at the end, so nothing is removed after the check. */
const own = withOwnTestDatabase("naiksemester");

const DAY = "7712-08-01";

describe("two requests on the first day of a period", () => {
  it("move the students on once: the second waits, then finds nothing left to do", async () => {
    await own.db.insert(academicPeriods).values({
      startYear: 7712,
      term: "odd",
      startsOn: DAY,
      endsOn: "7713-01-31",
    });
    const [program] = await own.db
      .insert(studyPrograms)
      .values({ name: "Prodi Uji Naik Bersamaan", code: "PUNBS" })
      .returning();
    if (!program) throw new Error("The study program was not added.");
    const [student] = await own.db
      .insert(students)
      .values({
        nim: "9977720100",
        name: "Naik Bersamaan Uji",
        studyProgramId: program.id,
        entryPath: "regular",
        sex: "male",
        cohortYear: 7712,
        semester: 1,
        stage: 1,
        semesterInStage: 1,
        semesterSetOn: "7712-05-01",
      })
      .returning({ id: students.id });
    if (!student) throw new Error("The student was not added.");

    await own.atOnce(
      (db) => moveStudentsOn(db, DAY),
      (db) => moveStudentsOn(db, DAY),
    );

    const [moved] = await own.db
      .select({ semester: students.semester, stage: students.stage })
      .from(students)
      .where(eq(students.id, student.id));
    expect(moved).toEqual({ semester: 2, stage: 1 });
  });
});
