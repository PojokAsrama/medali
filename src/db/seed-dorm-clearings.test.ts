// Sample Tahun akademik of this file: those of the app's sample data.
import { eq, isNotNull } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { violationStatus } from "@/features/dorm/violation-status";
import { dormViolationChanges, dormViolations } from "./schema";
import { fillWithSampleData } from "./seed";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

// Loading the whole sample set takes seconds when every check runs at
// once, and it waits behind other checks that write the same tables.
describe("the sample violations of BAM vercel", { timeout: 20_000 }, () => {
  it("are two in Masa advokasi BAM, some that count, and one cleared and logged", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);
      const now = new Date();
      const rows = await db
        .select()
        .from(dormViolations)
        .where(isNotNull(dormViolations.bamId));

      const cleared = rows.filter((row) => row.clearedAt !== null);
      const statuses = rows
        .filter((row) => row.clearedAt === null)
        .map((row) => violationStatus(row.announcedAt, null, now, true));
      expect(statuses.filter((each) => each === "bam_appeal")).toHaveLength(2);
      expect(statuses).toContain("escalated");
      expect(cleared).toHaveLength(1);
      const [one] = cleared;
      const lines = await db
        .select()
        .from(dormViolationChanges)
        .where(eq(dormViolationChanges.violationId, one?.id ?? ""));
      expect(lines.map((line) => line.action).sort()).toEqual([
        "cleared",
        "entered",
      ]);
    });
  });
});
