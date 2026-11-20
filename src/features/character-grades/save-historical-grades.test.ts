// Sample Tahun akademik of this file: 7473 to 7473.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { keepClosing } from "@/character-grades/keep-closing";
import { STARTING_SCHEME } from "@/character-grades/scheme-ids";
import type { Database } from "@/db/connect";
import { fixedCharacterGrades, semesterClosings } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestActor,
  addTestPeriods,
  addTestProgram,
  addTestStudents,
} from "@/features/activities/test-records";
import {
  ALREADY_CLOSED,
  NOT_ALLOWED_TO_UPLOAD,
  NOT_ENDED,
} from "./historical-period";
import {
  NOTHING_TO_SAVE,
  saveHistoricalGrades,
} from "./save-historical-grades";

/*
 * This file's own sample values: the Tahun akademik 7473, the program
 * UJIHISTORISSIMPAN, and the NIMs 9974730000 to 9974730099.
 */

const inTestDatabase = withTestDatabase();

const TITLES = "nim,kehadiran,pengasuhan,siku,skpm";
/** A day after both periods of 7473 have ended. */
const TODAY = "7474-08-01";

function fileOf(...lines: string[]) {
  return {
    name: "nilai-ganjil.csv",
    bytes: new TextEncoder().encode(lines.join("\n")),
  };
}

const FILE = fileOf(
  TITLES,
  '9974730001,"85,5",80,70,75',
  "9974730002,90,,70,75",
  "9974730404,90,80,70,75",
);

async function addRecords(db: Database) {
  const periods = await addTestPeriods(db, 7473);
  const programId = await addTestProgram(db, "UJIHISTORISSIMPAN");
  await addTestStudents(db, programId, [
    { nim: "9974730001", name: "Ani Uji Simpan Historis", cohortYear: 7471 },
    {
      nim: "9974730002",
      name: "Budi Uji Simpan Historis",
      cohortYear: 7471,
      status: "on_leave",
    },
  ]);
  const kepala = await addTestActor(db, "Kepala Uji Simpan Historis", [
    "head_of_unit",
  ]);
  return { periods, kepala };
}

async function closingsOf(db: Database, periodId: string) {
  return db
    .select()
    .from(semesterClosings)
    .where(eq(semesterClosings.periodId, periodId));
}

describe("saveHistoricalGrades", () => {
  it("keeps the ready rows as the fixed grades of the period, closing it with the scheme, the file name and the counts", async () => {
    await inTestDatabase(async (db) => {
      const { periods, kepala } = await addRecords(db);
      const id = crypto.randomUUID();

      const saved = await saveHistoricalGrades(
        db,
        kepala,
        id,
        periods.oddId,
        FILE,
        TODAY,
      );

      expect(saved).toEqual({
        ok: true,
        value: "Nilai historis Ganjil 7473/7474 tersimpan: 2 mahasiswa.",
      });
      const [closing, ...more] = await closingsOf(db, periods.oddId);
      expect(more).toEqual([]);
      expect(closing).toMatchObject({
        id,
        closedBy: kepala.id,
        fileName: "nilai-ganjil.csv",
        attendanceWeight: 25,
        aFrom: 85,
        passLetter: "B",
        students: 2,
        complete: 1,
        incomplete: 1,
      });
      expect(closing?.closedAt).toBeInstanceOf(Date);
      const grades = await db
        .select()
        .from(fixedCharacterGrades)
        .where(eq(fixedCharacterGrades.closingId, id));
      expect(grades.map((grade) => [grade.final, grade.letter])).toEqual(
        expect.arrayContaining([
          [77.6, "B"],
          [null, null],
        ]),
      );
    });
  });

  it("saves once when pressed twice: the second press is answered as the first", async () => {
    await inTestDatabase(async (db) => {
      const { periods, kepala } = await addRecords(db);
      const id = crypto.randomUUID();
      const save = () =>
        saveHistoricalGrades(db, kepala, id, periods.oddId, FILE, TODAY);

      const first = await save();
      const second = await save();

      expect(second).toEqual(first);
      expect(await closingsOf(db, periods.oddId)).toHaveLength(1);
    });
  });

  it("refuses a period that is already closed, by a closing or another upload", async () => {
    await inTestDatabase(async (db) => {
      const { periods, kepala } = await addRecords(db);
      await keepClosing(db, {
        periodId: periods.evenId,
        closedBy: kepala.id,
        scheme: STARTING_SCHEME,
        rows: [],
      });
      await saveHistoricalGrades(
        db,
        kepala,
        crypto.randomUUID(),
        periods.oddId,
        FILE,
        TODAY,
      );
      const again = (periodId: string) =>
        saveHistoricalGrades(
          db,
          kepala,
          crypto.randomUUID(),
          periodId,
          FILE,
          TODAY,
        );

      expect(await again(periods.evenId)).toEqual(ALREADY_CLOSED);
      expect(await again(periods.oddId)).toEqual(ALREADY_CLOSED);
      expect(await closingsOf(db, periods.oddId)).toHaveLength(1);
    });
  });

  it("refuses a period that has not ended, and saves nothing", async () => {
    await inTestDatabase(async (db) => {
      const { periods, kepala } = await addRecords(db);

      expect(
        await saveHistoricalGrades(
          db,
          kepala,
          crypto.randomUUID(),
          periods.evenId,
          FILE,
          "7474-07-31",
        ),
      ).toEqual(NOT_ENDED);
      expect(await closingsOf(db, periods.evenId)).toEqual([]);
    });
  });

  it("refuses anyone but Kepala Unit sending an upload by hand", async () => {
    await inTestDatabase(async (db) => {
      const { periods } = await addRecords(db);
      for (const role of ["director", "upk_staff", "assessor"] as const) {
        const other = await addTestActor(db, `Uji Simpan Historis ${role}`, [
          role,
        ]);

        expect(
          await saveHistoricalGrades(
            db,
            other,
            crypto.randomUUID(),
            periods.oddId,
            FILE,
            TODAY,
          ),
        ).toEqual(NOT_ALLOWED_TO_UPLOAD);
      }
      expect(await closingsOf(db, periods.oddId)).toEqual([]);
    });
  });

  it("refuses a file with no row to save, a file that is not CSV, and one that lacks a column, and keeps the period open", async () => {
    await inTestDatabase(async (db) => {
      const { periods, kepala } = await addRecords(db);
      const save = (file: { name: string; bytes: Uint8Array }) =>
        saveHistoricalGrades(
          db,
          kepala,
          crypto.randomUUID(),
          periods.oddId,
          file,
          TODAY,
        );

      expect(await save(fileOf(TITLES, "9974730404,90,80,70,75"))).toEqual(
        NOTHING_TO_SAVE,
      );
      expect(await save({ ...FILE, name: "nilai.xlsx" })).toMatchObject({
        ok: false,
      });
      expect(
        await save(fileOf("nim,kehadiran,pengasuhan,skpm", "9974730001,1,2,3")),
      ).toMatchObject({ ok: false });
      expect(await closingsOf(db, periods.oddId)).toEqual([]);
    });
  });
});
