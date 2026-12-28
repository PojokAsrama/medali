// Sample Tahun akademik of this file: 7710 to 7711.
// Sample NIMs of this file: 9977720000 to 9977720099.
import { eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  mentorGroupMembers,
  mentorGroups,
  students,
  studyPrograms,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { moveStudentsOn } from "./move-students-on";

const inTestDatabase = withTestDatabase();

const ODD = {
  startYear: 7710,
  term: "odd",
  startsOn: "7710-08-01",
  endsOn: "7711-01-31",
} as const;

const EVEN = {
  startYear: 7710,
  term: "even",
  startsOn: "7711-02-01",
  endsOn: "7711-07-31",
} as const;

const SET_ON = "7710-05-01";

type Status = "active" | "on_leave" | "inactive";

interface Entered {
  semester: number;
  stage: number;
  semesterInStage?: number;
  status?: Status;
  semesterSetOn?: string;
}

let nextNim = 0;

/** Adds students as entered, and gives back their keys in that order. */
async function addStudents(
  db: Database,
  entered: readonly Entered[],
): Promise<string[]> {
  const [program] = await db
    .insert(studyPrograms)
    .values({ name: "Prodi Uji Naik Semester", code: "PUNSM" })
    .returning();
  if (!program) throw new Error("The study program was not added.");
  const rows = entered.map((one) => ({
    nim: `99777200${String(nextNim++ % 100).padStart(2, "0")}`,
    name: "Naik Semester Uji",
    studyProgramId: program.id,
    entryPath: "regular" as const,
    sex: "female" as const,
    cohortYear: 7710,
    semester: one.semester,
    stage: one.stage,
    semesterInStage: one.semesterInStage ?? 1,
    status: one.status ?? "active",
    semesterSetOn: one.semesterSetOn ?? SET_ON,
  }));
  const added = await db
    .insert(students)
    .values(rows)
    .returning({ id: students.id });
  return added.map((row) => row.id);
}

async function placesOf(db: Database, ids: readonly string[]) {
  const rows = await db
    .select({
      id: students.id,
      semester: students.semester,
      stage: students.stage,
      semesterInStage: students.semesterInStage,
      semesterSetOn: students.semesterSetOn,
    })
    .from(students)
    .where(inArray(students.id, [...ids]));
  return ids.map((id) => {
    const row = rows.find((one) => one.id === id);
    if (!row) throw new Error("A student was not found.");
    const { id: _, ...place } = row;
    return place;
  });
}

async function addPeriod(db: Database, period: typeof ODD | typeof EVEN) {
  const [added] = await db.insert(academicPeriods).values(period).returning();
  if (!added) throw new Error("The period was not added.");
  return added;
}

async function movedOnAtOf(db: Database, id: string) {
  const [period] = await db
    .select({ at: academicPeriods.studentsMovedOnAt })
    .from(academicPeriods)
    .where(eq(academicPeriods.id, id));
  return period?.at ?? null;
}

describe("moveStudentsOn", () => {
  it("counts the move as a change to the record of each student who moved, and only theirs", async () => {
    await inTestDatabase(async (db) => {
      await addPeriod(db, ODD);
      const ids = await addStudents(db, [
        { semester: 1, stage: 1 },
        { semester: 12, stage: 4, semesterInStage: 2 },
        { semester: 1, stage: 1, status: "on_leave" },
      ]);

      await moveStudentsOn(db, "7710-08-01");

      const rows = await db
        .select({ id: students.id, version: students.version })
        .from(students)
        .where(inArray(students.id, ids));
      const versions = ids.map(
        (id) => rows.find((row) => row.id === id)?.version,
      );
      expect(versions).toEqual([2, 1, 1]);
    });
  });

  it("moves each Aktif student on once when a period has begun, and marks it", async () => {
    await inTestDatabase(async (db) => {
      const period = await addPeriod(db, ODD);
      const ids = await addStudents(db, [
        { semester: 1, stage: 1 },
        { semester: 2, stage: 1, semesterInStage: 2 },
        { semester: 12, stage: 4, semesterInStage: 2 },
      ]);

      await moveStudentsOn(db, "7710-08-01");

      expect(await placesOf(db, ids)).toEqual([
        {
          semester: 2,
          stage: 1,
          semesterInStage: 2,
          semesterSetOn: "7710-08-01",
        },
        {
          semester: 3,
          stage: 2,
          semesterInStage: 1,
          semesterSetOn: "7710-08-01",
        },
        {
          semester: 12,
          stage: 4,
          semesterInStage: 2,
          semesterSetOn: "7710-08-01",
        },
      ]);
      expect(await movedOnAtOf(db, period.id)).toBeInstanceOf(Date);
    });
  });

  it("does not move anyone a second time in the same period", async () => {
    await inTestDatabase(async (db) => {
      await addPeriod(db, ODD);
      const ids = await addStudents(db, [{ semester: 1, stage: 1 }]);

      await moveStudentsOn(db, "7710-08-01");
      await moveStudentsOn(db, "7710-08-01");
      await moveStudentsOn(db, "7710-10-12");

      expect(await placesOf(db, ids)).toEqual([
        {
          semester: 2,
          stage: 1,
          semesterInStage: 2,
          semesterSetOn: "7710-08-01",
        },
      ]);
    });
  });

  it("does not move a student who is not Aktif", async () => {
    await inTestDatabase(async (db) => {
      await addPeriod(db, ODD);
      const ids = await addStudents(db, [
        { semester: 3, stage: 2, status: "on_leave" },
        { semester: 3, stage: 2, status: "inactive" },
      ]);

      await moveStudentsOn(db, "7710-08-01");

      const unmoved = {
        semester: 3,
        stage: 2,
        semesterInStage: 1,
        semesterSetOn: SET_ON,
      };
      expect(await placesOf(db, ids)).toEqual([unmoved, unmoved]);
    });
  });

  it("moves a student on once for each of two periods that began since", async () => {
    await inTestDatabase(async (db) => {
      const odd = await addPeriod(db, ODD);
      const even = await addPeriod(db, EVEN);
      const ids = await addStudents(db, [{ semester: 1, stage: 1 }]);

      await moveStudentsOn(db, "7711-02-10");

      expect(await placesOf(db, ids)).toEqual([
        {
          semester: 3,
          stage: 2,
          semesterInStage: 1,
          semesterSetOn: "7711-02-10",
        },
      ]);
      expect(await movedOnAtOf(db, odd.id)).toBeInstanceOf(Date);
      expect(await movedOnAtOf(db, even.id)).toBeInstanceOf(Date);
    });
  });

  it("moves nobody for a period that has not begun, and leaves it unmarked", async () => {
    await inTestDatabase(async (db) => {
      const period = await addPeriod(db, ODD);
      const ids = await addStudents(db, [{ semester: 1, stage: 1 }]);

      await moveStudentsOn(db, "7710-07-31");

      expect(await placesOf(db, ids)).toEqual([
        { semester: 1, stage: 1, semesterInStage: 1, semesterSetOn: SET_ON },
      ]);
      expect(await movedOnAtOf(db, period.id)).toBeNull();
    });
  });

  it("does not move a student whose values were set on or after the period began", async () => {
    await inTestDatabase(async (db) => {
      const period = await addPeriod(db, ODD);
      const ids = await addStudents(db, [
        { semester: 1, stage: 1, semesterSetOn: "7710-08-01" },
        { semester: 1, stage: 1, semesterSetOn: "7710-08-05" },
      ]);

      await moveStudentsOn(db, "7710-08-05");

      expect(await placesOf(db, ids)).toEqual([
        {
          semester: 1,
          stage: 1,
          semesterInStage: 1,
          semesterSetOn: "7710-08-01",
        },
        {
          semester: 1,
          stage: 1,
          semesterInStage: 1,
          semesterSetOn: "7710-08-05",
        },
      ]);
      expect(await movedOnAtOf(db, period.id)).toBeInstanceOf(Date);
    });
  });

  it("never moves anyone again for a marked period whose start day is changed", async () => {
    await inTestDatabase(async (db) => {
      const period = await addPeriod(db, ODD);
      const ids = await addStudents(db, [{ semester: 1, stage: 1 }]);
      await moveStudentsOn(db, "7710-08-01");

      await db
        .update(academicPeriods)
        .set({ startsOn: "7710-08-20" })
        .where(eq(academicPeriods.id, period.id));
      await moveStudentsOn(db, "7710-08-20");

      expect(await placesOf(db, ids)).toEqual([
        {
          semester: 2,
          stage: 1,
          semesterInStage: 2,
          semesterSetOn: "7710-08-01",
        },
      ]);
    });
  });

  it("takes a student who moves on to another Tahapan out of their group, ending a group they leave empty, and keeps one who stays in the Tahapan", async () => {
    await inTestDatabase(async (db) => {
      await addPeriod(db, ODD);
      const [stays, leaves, alone] = await addStudents(db, [
        { semester: 1, stage: 1 },
        { semester: 2, stage: 1, semesterInStage: 2 },
        { semester: 2, stage: 1, semesterInStage: 2 },
      ]);
      if (!stays || !leaves || !alone) throw new Error("Not added.");
      const [student] = await db
        .select({ programId: students.studyProgramId })
        .from(students)
        .where(eq(students.id, stays));
      const group = (number: number) => ({
        studyProgramId: student?.programId ?? 0,
        entryPath: "regular" as const,
        stage: 1,
        number,
        startsOn: "7709-09-01",
      });
      const [kept, emptied] = await db
        .insert(mentorGroups)
        .values([group(1), group(2)])
        .returning({ id: mentorGroups.id });
      if (!kept || !emptied) throw new Error("The groups were not added.");
      await db.insert(mentorGroupMembers).values([
        { groupId: kept.id, studentId: stays },
        { groupId: kept.id, studentId: leaves },
        { groupId: emptied.id, studentId: alone },
      ]);

      await moveStudentsOn(db, "7710-08-01");

      const members = await db
        .select({ studentId: mentorGroupMembers.studentId })
        .from(mentorGroupMembers)
        .where(inArray(mentorGroupMembers.groupId, [kept.id, emptied.id]));
      expect(members).toEqual([{ studentId: stays }]);
      const ended = await db
        .select({ id: mentorGroups.id, endedAt: mentorGroups.endedAt })
        .from(mentorGroups)
        .where(inArray(mentorGroups.id, [kept.id, emptied.id]));
      expect(ended.find((one) => one.id === kept.id)?.endedAt).toBeNull();
      expect(
        ended.find((one) => one.id === emptied.id)?.endedAt,
      ).toBeInstanceOf(Date);
    });
  });
});
