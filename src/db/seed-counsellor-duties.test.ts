// Sample Tahun akademik of this file: those of the app's sample data.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { SAMPLE_COUNSELLOR_DUTIES } from "./sample-counsellor-duties";
import { accountRoles, accounts, counsellorDuties } from "./schema";
import { fillWithSampleData } from "./seed";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

// Loading the whole sample set takes seconds when every check runs at once.
describe("the sample days on duty", { timeout: 20_000 }, () => {
  it("are added for each sample Konselor, set by Kepala Unit", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const kept = await db
        .select({
          name: accounts.name,
          days: counsellorDuties.days,
          role: accountRoles.role,
        })
        .from(counsellorDuties)
        .innerJoin(accounts, eq(accounts.id, counsellorDuties.accountId))
        .innerJoin(
          accountRoles,
          eq(accountRoles.accountId, counsellorDuties.changedBy),
        )
        .orderBy(accounts.name);

      expect(kept).toEqual(
        SAMPLE_COUNSELLOR_DUTIES.map(({ name, days }) => ({
          name,
          days,
          role: "head_of_unit",
        })),
      );
    });
  });
});
