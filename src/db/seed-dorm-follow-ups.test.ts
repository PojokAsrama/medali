// Sample Tahun akademik of this file: those of the app's sample data.
import { isNotNull } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
  dormFollowUpMarks,
  dormViolationChanges,
  dormViolations,
} from "./schema";
import { fillWithSampleData } from "./seed";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

// Loading the whole sample set takes seconds when every check runs at
// once, and it waits behind other checks that write the same tables.
describe("the sample follow-ups not carried out", { timeout: 20_000 }, () => {
  it("are one open and one closed, each logged, with a third violation of the file left to mark", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);
      const now = new Date();

      const fromFile = await db
        .select()
        .from(dormViolations)
        .where(isNotNull(dormViolations.bamId));
      const marks = await db.select().from(dormFollowUpMarks);
      const lines = await db.select().from(dormViolationChanges);

      expect(fromFile).toHaveLength(3);
      expect(marks.map((mark) => mark.closedAt !== null).sort()).toEqual([
        false,
        true,
      ]);
      for (const mark of marks) {
        const actions = lines
          .filter((line) => line.violationId === mark.violationId)
          .map((line) => line.action);
        const closing = mark.closedAt === null ? [] : ["follow_up_done"];
        expect(actions.sort()).toEqual(
          ["entered", "follow_up_missed", ...closing].sort(),
        );
        const last = mark.closedAt ?? mark.enteredAt;
        expect(last.getTime()).toBeLessThanOrEqual(now.getTime());
      }
    });
  });
});
