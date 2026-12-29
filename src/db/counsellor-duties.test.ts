import { describe, expect, it } from "vitest";
import type { Database } from "./connect";
import { accounts, counsellorDuties } from "./schema";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

async function addAccount(db: Database): Promise<string> {
  const [account] = await db
    .insert(accounts)
    .values({ name: "Konselor Uji Bertugas" })
    .returning({ id: accounts.id });
  if (!account) throw new Error("The account was not added.");
  return account.id;
}

function dutyOf(accountId: string, days: number[]) {
  return { accountId, days, changedBy: accountId, changedAt: new Date() };
}

describe("the days on duty of a Konselor", () => {
  it("keeps Senin to Jumat, and no day at all", async () => {
    await inTestDatabase(async (db) => {
      const id = await addAccount(db);
      await db.insert(counsellorDuties).values(dutyOf(id, [1, 2, 3, 4, 5]));
      await db.update(counsellorDuties).set({ days: [] });

      const kept = await db
        .select({ days: counsellorDuties.days })
        .from(counsellorDuties);
      expect(kept).toEqual([{ days: [] }]);
    });
  });

  it("refuses Sabtu, Minggu and any other number", async () => {
    for (const day of [0, 6, 7]) {
      await inTestDatabase(async (db) => {
        const id = await addAccount(db);
        await expect(
          db.insert(counsellorDuties).values(dutyOf(id, [1, day])),
        ).rejects.toThrow();
      });
    }
  });

  it("keeps one row per Konselor", async () => {
    await inTestDatabase(async (db) => {
      const id = await addAccount(db);
      await db.insert(counsellorDuties).values(dutyOf(id, [1]));
      await expect(
        db.insert(counsellorDuties).values(dutyOf(id, [2])),
      ).rejects.toThrow();
    });
  });
});
