import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import type { SentFile } from "@/files/file-check";
import { notNewStudent, UNKNOWN_NIM } from "./group-file";
import { checkSentGroupFile } from "./group-file-check";
import { NAME_TAKEN } from "./group-name";
import {
  addTestGroupMembers,
  addTestLiveGroup,
  addTestProgram,
  addTestStudents,
} from "./test-records";

const inTestDatabase = withTestDatabase();

const YEAR = 2047;

function csv(text: string): SentFile {
  return { name: "kelompok.csv", bytes: new TextEncoder().encode(text) };
}

describe("checkSentGroupFile", () => {
  it("checks the rows against the new students of the angkatan, read at the server", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJIBERKAS");
      const [waiting] = await addTestStudents(db, program, 3, 9948000001, {
        cohortYear: YEAR,
      });
      await addTestStudents(db, program, 1, 9948000101, { cohortYear: 2040 });
      await addTestStudents(db, program, 1, 9948000201, {
        cohortYear: YEAR,
        status: "on_leave",
      });

      const checked = await checkSentGroupFile(
        db,
        YEAR,
        csv(
          "NIM,Nama Kelompok\n9948000001,Kelompok A\n9948000101,Kelompok A\n9948000201,Kelompok A\n9948999999,Kelompok A\n",
        ),
      );

      expect(checked).toEqual({
        ok: true,
        value: {
          groups: [
            {
              name: "Kelompok A",
              studyProgramId: program,
              entryPath: "regular",
              studentIds: [waiting],
            },
          ],
          skipped: [
            { row: 3, nim: "9948000101", reason: notNewStudent(YEAR) },
            { row: 4, nim: "9948000201", reason: notNewStudent(YEAR) },
            { row: 5, nim: "9948999999", reason: UNKNOWN_NIM },
          ],
          notInFile: 2,
        },
      });
    });
  });

  it("skips a student who is already in a group in force, and a name a group in force has", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJIBERKAS");
      const placed = await addTestStudents(db, program, 1, 9948000301, {
        cohortYear: YEAR,
      });
      await addTestStudents(db, program, 1, 9948000302, { cohortYear: YEAR });
      const live = await addTestLiveGroup(db, program, { cohortYear: YEAR });
      await addTestGroupMembers(db, live, placed);

      const checked = await checkSentGroupFile(
        db,
        YEAR,
        csv("9948000301,Kelompok B\n9948000302,KP 47-UJIBERKAS-01\n"),
      );

      expect(checked.ok && checked.value.skipped).toEqual([
        { row: 1, nim: "9948000301", reason: notNewStudent(YEAR) },
        { row: 2, nim: "9948000302", reason: NAME_TAKEN },
      ]);
    });
  });

  it("checks a file of as many rows as fit in 1 MB", async () => {
    await inTestDatabase(async (db) => {
      const rows = Array.from(
        { length: 75_000 },
        (_, index) => `${9_900_000_000 + index},K`,
      );
      const file = csv(["NIM,Nama Kelompok", ...rows].join("\n"));
      expect(file.bytes.length).toBeLessThan(1024 * 1024);

      const checked = await checkSentGroupFile(db, YEAR, file);

      expect(checked.ok && checked.value.skipped).toHaveLength(75_000);
    });
  });

  it("refuses a file that is not CSV", async () => {
    await inTestDatabase(async (db) => {
      const checked = await checkSentGroupFile(db, YEAR, {
        name: "kelompok.xlsx",
        bytes: new TextEncoder().encode("x"),
      });

      expect(checked.ok).toBe(false);
    });
  });
});
