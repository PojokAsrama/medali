import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestGroupMembers,
  addTestLiveGroup,
  addTestProgram,
  addTestStudents,
  onlyProgram,
} from "./test-records";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

const inTestDatabase = withTestDatabase();

const YEAR = 2043;
/** The Tahapan the file's students wait in: Penumbuhan. */
const STAGE = 2;
const OF_YEAR = { cohortYear: YEAR, stage: STAGE };

describe("readWaitingStudents", () => {
  it("gives the Aktif students of the Tahapan who are in no group, by NIM, with their angkatan", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJITUNGGU");
      const [first, second] = await addTestStudents(
        db,
        program,
        2,
        9943000001,
        OF_YEAR,
      );

      const waiting = await readWaitingStudents(db, EVERY_ROW, STAGE);

      expect(waiting.map((student) => student.id)).toEqual([first, second]);
      expect(waiting[0]).toMatchObject({
        nim: "9943000001",
        programName: "UJITUNGGU",
        studyProgramId: program,
        entryPath: "regular",
        cohortYear: YEAR,
      });
    });
  });

  it("keeps students of every angkatan of the Tahapan", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJITUNGGU");
      const older = await addTestStudents(db, program, 1, 9943000401, {
        ...OF_YEAR,
        cohortYear: 2040,
      });
      const own = await addTestStudents(db, program, 1, 9943000402, OF_YEAR);

      const waiting = await readWaitingStudents(db, EVERY_ROW, STAGE);

      expect(waiting.map((student) => student.id)).toEqual([...older, ...own]);
      expect(waiting.map((student) => student.cohortYear)).toEqual([
        2040,
        YEAR,
      ]);
    });
  });

  it("leaves out a student on Cuti, a Non aktif one, a removed one and one of another Tahapan", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJITUNGGU");
      const remover = await addTestStudents(db, program, 1, 9943000101, {
        cohortYear: YEAR,
        stage: STAGE + 1,
      });
      await addTestStudents(db, program, 1, 9943000102, {
        ...OF_YEAR,
        status: "on_leave",
      });
      await addTestStudents(db, program, 1, 9943000103, {
        ...OF_YEAR,
        status: "inactive",
      });
      await addTestStudents(db, program, 1, 9943000104, {
        ...OF_YEAR,
        deletedAt: new Date(),
      });

      const waiting = await readWaitingStudents(db, EVERY_ROW, STAGE);

      expect(remover).toHaveLength(1);
      expect(waiting).toEqual([]);
    });
  });

  it("leaves out a student of a group in force, also once they move on to the next Tahapan, and keeps one whose group is ended", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJITUNGGU");
      const [placed, freed] = await addTestStudents(
        db,
        program,
        2,
        9943000201,
        OF_YEAR,
      );
      const live = await addTestLiveGroup(db, program, { cohortYear: YEAR });
      const ended = await addTestLiveGroup(db, program, {
        cohortYear: YEAR,
        number: 2,
        isEnded: true,
      });
      await addTestGroupMembers(db, live, [placed ?? ""]);
      await addTestGroupMembers(db, ended, [freed ?? ""]);
      await db
        .update(students)
        .set({ stage: STAGE + 1 })
        .where(eq(students.id, placed ?? ""));

      const waiting = await readWaitingStudents(db, EVERY_ROW, STAGE);
      const movedOn = await readWaitingStudents(db, EVERY_ROW, STAGE + 1);

      expect(waiting.map((student) => student.id)).toEqual([freed]);
      expect(movedOn).toEqual([]);
    });
  });

  it("gives a head of a study program the students of that program only", async () => {
    await inTestDatabase(async (db) => {
      const own = await addTestProgram(db, "UJITUNGGU");
      const other = await addTestProgram(db, "UJITUNGGU2");
      const mine = await addTestStudents(db, own, 2, 9943000301, OF_YEAR);
      await addTestStudents(db, other, 3, 9943000311, OF_YEAR);

      const seen = await readWaitingStudents(db, onlyProgram(own), STAGE);
      const none = await readWaitingStudents(
        db,
        { kind: "some", studyProgramIds: [], menteesOf: [], studentIds: [] },
        STAGE,
      );

      expect(seen.map((student) => student.id)).toEqual(mine);
      expect(none).toEqual([]);
    });
  });
});
