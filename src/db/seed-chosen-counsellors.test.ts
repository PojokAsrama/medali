// Sample Tahun akademik of this file: those of the app's sample data.
import { eq, isNotNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { isOnDuty } from "@/features/counselling/on-duty";
import { SAMPLE_SCHEDULES } from "./sample-counselling-schedules";
import { accounts, counsellingSchedules, students } from "./schema";
import { fillWithSampleData } from "./seed";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

const chosen = alias(accounts, "chosen");

// Loading the whole sample set takes seconds when every check runs at once.
describe("the sample requests for a Konselor picked", {
  timeout: 20_000,
}, () => {
  it("keep the Konselor each student picked, on a day that Konselor is on duty, and none for the others", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const kept = await db
        .select({
          nim: students.nim,
          name: chosen.name,
          id: chosen.id,
          day: counsellingSchedules.day,
        })
        .from(counsellingSchedules)
        .innerJoin(students, eq(students.id, counsellingSchedules.studentId))
        .innerJoin(
          chosen,
          eq(chosen.id, counsellingSchedules.chosenCounsellorId),
        )
        .where(isNotNull(counsellingSchedules.chosenCounsellorId));

      const picks = SAMPLE_SCHEDULES.filter((sample) => sample.chosen);
      expect(
        kept
          .map(({ nim, name }) => ({ nim, name }))
          .sort((a, b) => a.nim.localeCompare(b.nim)),
      ).toEqual(
        picks
          .map(({ nim, chosen: name }) => ({ nim, name }))
          .sort((a, b) => a.nim.localeCompare(b.nim)),
      );
      for (const request of kept) {
        if (request.day === null) throw new Error("A request has no day.");
        expect(await isOnDuty(db, request.id, request.day)).toBe(true);
      }
    });
  });
});
