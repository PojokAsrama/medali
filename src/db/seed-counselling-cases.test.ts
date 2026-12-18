// Sample Tahun akademik of this file: those of the app's sample data.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { SAMPLE_CLOSED_CASES } from "./sample-counselling-cases";
import { counsellingCaseChanges, counsellingCases, students } from "./schema";
import { fillWithSampleData } from "./seed";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

// Loading the whole sample set takes seconds when every check runs at once.
describe("the sample closings of counselling", { timeout: 20_000 }, () => {
  it("are added as Closed, each with its log line", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const kept = await db
        .select({
          nim: students.nim,
          status: counsellingCases.status,
          after: counsellingCaseChanges.statusAfter,
        })
        .from(counsellingCases)
        .innerJoin(students, eq(students.id, counsellingCases.studentId))
        .innerJoin(
          counsellingCaseChanges,
          eq(counsellingCaseChanges.caseId, counsellingCases.id),
        );

      expect(kept).toEqual(
        SAMPLE_CLOSED_CASES.map(({ nim }) => ({
          nim,
          status: "closed",
          after: "closed",
        })),
      );
    });
  });
});
