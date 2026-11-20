// Sample Tahun akademik of this file: 7472 to 7472.
import { describe, expect, it } from "vitest";
import { keepClosing } from "@/character-grades/keep-closing";
import { STARTING_SCHEME } from "@/character-grades/scheme-ids";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestActor,
  addTestPeriods,
  addTestProgram,
  addTestStudents,
} from "@/features/activities/test-records";
import { UNKNOWN_NIM } from "./historical-file";
import { previewHistoricalFile } from "./historical-file-check";
import {
  ALREADY_CLOSED,
  NO_PERIOD,
  NOT_ALLOWED_TO_UPLOAD,
  NOT_ENDED,
  PERIOD_NOT_FOUND,
} from "./historical-period";

/*
 * This file's own sample values: the Tahun akademik 7472, the program
 * UJIHISTORISCEK, and the NIMs 9974720000 to 9974720099.
 */

const inTestDatabase = withTestDatabase();

const TITLES = "nim,kehadiran,pengasuhan,siku,skpm";
/** A day after both periods of 7472 have ended. */
const TODAY = "7473-08-01";

function fileOf(...lines: string[]) {
  return {
    name: "nilai-lama.csv",
    bytes: new TextEncoder().encode(lines.join("\n")),
  };
}

async function addRecords(db: Database) {
  const periods = await addTestPeriods(db, 7472);
  const programId = await addTestProgram(db, "UJIHISTORISCEK");
  await addTestStudents(db, programId, [
    { nim: "9974720001", name: "Ani Uji Historis", cohortYear: 7470 },
    {
      nim: "9974720002",
      name: "Budi Uji Historis",
      cohortYear: 7470,
      status: "inactive",
    },
    {
      nim: "9974720003",
      name: "Cici Uji Historis",
      cohortYear: 7470,
      deletedAt: new Date("7472-09-01T00:00:00Z"),
    },
  ]);
  const kepala = await addTestActor(db, "Kepala Uji Historis Cek", [
    "head_of_unit",
  ]);
  return { periods, kepala };
}

describe("previewHistoricalFile", () => {
  it("shows the ready rows with Nilai akhir and Huruf and the skipped rows, and saves nothing", async () => {
    await inTestDatabase(async (db) => {
      const { periods, kepala } = await addRecords(db);
      const file = fileOf(
        TITLES,
        "9974720001,90,80,70,75",
        "9974720002,,80,70,75",
        "9974720003,90,80,70,75",
        "9974720001,100,100,100,100",
      );

      const preview = await previewHistoricalFile(
        db,
        kepala,
        periods.oddId,
        file,
        TODAY,
      );

      expect(preview).toEqual({
        ok: true,
        value: {
          ready: 2,
          firstRows: [
            {
              row: 5,
              nim: "9974720001",
              name: "Ani Uji Historis",
              parts: { attendance: 100, mentoring: 100, siku: 100, skpm: 100 },
              grade: { complete: true, final: 100, letter: "A", passes: true },
            },
            {
              row: 3,
              nim: "9974720002",
              name: "Budi Uji Historis",
              parts: { attendance: null, mentoring: 80, siku: 70, skpm: 75 },
              grade: { complete: false },
            },
          ],
          skipped: 1,
          firstSkipped: [{ row: 4, nim: "9974720003", reason: UNKNOWN_NIM }],
          duplicates: 1,
        },
      });
    });
  });

  it("refuses an account that may not close a semester", async () => {
    await inTestDatabase(async (db) => {
      const { periods } = await addRecords(db);
      const director = await addTestActor(db, "Direktur Uji Historis Cek", [
        "director",
      ]);

      expect(
        await previewHistoricalFile(
          db,
          director,
          periods.oddId,
          fileOf(TITLES, "9974720001,90,80,70,75"),
          TODAY,
        ),
      ).toEqual(NOT_ALLOWED_TO_UPLOAD);
    });
  });

  it("refuses no period, an unknown one, one that has not ended, and one that is closed", async () => {
    await inTestDatabase(async (db) => {
      const { periods, kepala } = await addRecords(db);
      await keepClosing(db, {
        periodId: periods.evenId,
        closedBy: kepala.id,
        scheme: STARTING_SCHEME,
        rows: [],
      });
      const file = fileOf(TITLES, "9974720001,90,80,70,75");
      const preview = (periodId: string, today = TODAY) =>
        previewHistoricalFile(db, kepala, periodId, file, today);

      expect(await preview("")).toEqual(NO_PERIOD);
      expect(await preview("bukan-periode")).toEqual(PERIOD_NOT_FOUND);
      expect(await preview("7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d")).toEqual(
        PERIOD_NOT_FOUND,
      );
      expect(await preview(periods.oddId, "7473-01-31")).toEqual(NOT_ENDED);
      expect(await preview(periods.evenId)).toEqual(ALREADY_CLOSED);
    });
  });

  it("refuses a file that is not CSV or lacks a column, saying what is wrong", async () => {
    await inTestDatabase(async (db) => {
      const { periods, kepala } = await addRecords(db);
      const preview = (file: { name: string; bytes: Uint8Array }) =>
        previewHistoricalFile(db, kepala, periods.oddId, file, TODAY);

      expect(
        await preview({ ...fileOf(TITLES), name: "nilai.xlsx" }),
      ).toMatchObject({ ok: false, error: expect.stringContaining("CSV") });
      expect(
        await preview(fileOf("nim,kehadiran,pengasuhan,skpm", "1,2,3,4")),
      ).toEqual({
        ok: false,
        error:
          "Kolom tidak ditemukan: siku. Samakan judul kolom dengan templat.",
      });
    });
  });
});
