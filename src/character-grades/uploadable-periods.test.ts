// Sample Tahun akademik of this file: 7470 to 7471.
import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestActor,
  addTestPeriods,
} from "@/features/activities/test-records";
import { keepClosing } from "./keep-closing";
import { STARTING_SCHEME } from "./scheme-ids";
import { readUploadablePeriods } from "./uploadable-periods";

const inTestDatabase = withTestDatabase();

describe("readUploadablePeriods", () => {
  it("gives each period that has ended and is not closed, newest first", async () => {
    await inTestDatabase(async (db) => {
      const older = await addTestPeriods(db, 7470);
      const newer = await addTestPeriods(db, 7471);
      const kepala = await addTestActor(db, "Kepala Uji Periode Unggah", [
        "head_of_unit",
      ]);
      await keepClosing(db, {
        periodId: older.evenId,
        closedBy: kepala.id,
        scheme: STARTING_SCHEME,
        rows: [],
      });
      const ours = new Set([
        older.oddId,
        older.evenId,
        newer.oddId,
        newer.evenId,
      ]);

      // The even period of 7471 ends on 7472-07-31: not yet on that day.
      const periods = await readUploadablePeriods(db, "7472-07-31");

      expect(periods.filter((period) => ours.has(period.id))).toEqual([
        { id: newer.oddId, startYear: 7471, term: "odd" },
        { id: older.oddId, startYear: 7470, term: "odd" },
      ]);
    });
  });

  it("gives the period once its last day has passed", async () => {
    await inTestDatabase(async (db) => {
      const periods = await addTestPeriods(db, 7470);

      const ended = await readUploadablePeriods(db, "7471-08-01");

      expect(ended.map((period) => period.id)).toContain(periods.evenId);
    });
  });
});
