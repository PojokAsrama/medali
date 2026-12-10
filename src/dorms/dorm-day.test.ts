// Sample Tahun akademik of this file: 7705 to 7705.
import { describe, expect, it } from "vitest";
import { academicPeriods } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readDormDay } from "./dorm-day";

const inTestDatabase = withTestDatabase();

describe("readDormDay", () => {
  it("gives the day once an academic period runs, and null before the first", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values({
        startYear: 7705,
        term: "odd",
        startsOn: "7705-08-01",
        endsOn: "7706-01-31",
      });

      expect(await readDormDay(db, "7705-10-12")).toBe("7705-10-12");
      expect(await readDormDay(db, "7705-07-01")).toBeNull();
    });
  });
});
