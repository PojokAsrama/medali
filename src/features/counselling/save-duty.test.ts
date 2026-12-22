import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import { ROLE_IDS, type RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { accountRoles, accounts, counsellorDuties } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  DAYS_NOT_VALID,
  DUTY_CHANGED_SINCE,
  DUTY_NOT_ALLOWED,
  NOT_A_COUNSELLOR,
} from "./duty-words";
import { saveDuty } from "./save-duty";

const inTestDatabase = withTestDatabase();

const FIRST = new Date("2026-12-01T03:00:00Z");
const LATER = new Date("2026-12-02T03:00:00Z");

async function addAccount(
  db: Database,
  name: string,
  roles: RoleId[],
): Promise<AccountForAccess> {
  const [account] = await db
    .insert(accounts)
    .values({ name })
    .returning({ id: accounts.id });
  if (!account) throw new Error("The account was not added.");
  for (const role of roles) {
    await db.insert(accountRoles).values({ accountId: account.id, role });
  }
  return { id: account.id, roles, studyProgramId: null, studentId: null };
}

async function keptOf(db: Database, accountId: string) {
  return db
    .select({
      days: counsellorDuties.days,
      changedBy: counsellorDuties.changedBy,
      changedAt: counsellorDuties.changedAt,
    })
    .from(counsellorDuties)
    .where(eq(counsellorDuties.accountId, accountId));
}

async function twoAccounts(db: Database) {
  const head = await addAccount(db, "Kepala Uji Simpan", ["head_of_unit"]);
  const counsellor = await addAccount(db, "Ayu Uji Simpan", ["counsellor"]);
  return { head, counsellor };
}

describe("Simpan on Konselor yang bertugas", () => {
  it("keeps the days of a Konselor never set, in their order, with who and when, and says so", async () => {
    await inTestDatabase(async (db) => {
      const { head, counsellor } = await twoAccounts(db);

      const outcome = await saveDuty(
        db,
        head,
        { accountId: counsellor.id, days: [4, 1, 4], seen: null },
        FIRST,
      );

      expect(outcome).toEqual({
        kind: "kept",
        done: "Jadwal bertugas Ayu Uji Simpan disimpan.",
      });
      expect(await keptOf(db, counsellor.id)).toEqual([
        { days: [1, 4], changedBy: head.id, changedAt: FIRST },
      ]);
    });
  });

  it("changes the days kept, also to no day at all", async () => {
    await inTestDatabase(async (db) => {
      const { head, counsellor } = await twoAccounts(db);
      await saveDuty(
        db,
        head,
        { accountId: counsellor.id, days: [1], seen: null },
        FIRST,
      );

      const outcome = await saveDuty(
        db,
        head,
        { accountId: counsellor.id, days: [], seen: FIRST.toISOString() },
        LATER,
      );

      expect(outcome.kind).toBe("kept");
      expect(await keptOf(db, counsellor.id)).toEqual([
        { days: [], changedBy: head.id, changedAt: LATER },
      ]);
    });
  });

  it("refuses a save when a colleague saved the same Konselor first, keeping theirs", async () => {
    await inTestDatabase(async (db) => {
      const { head, counsellor } = await twoAccounts(db);
      const colleague = await addAccount(db, "Rekan Uji Simpan", [
        "head_of_unit",
      ]);
      await saveDuty(
        db,
        colleague,
        { accountId: counsellor.id, days: [2], seen: null },
        FIRST,
      );

      const outcome = await saveDuty(
        db,
        head,
        { accountId: counsellor.id, days: [3], seen: null },
        LATER,
      );

      expect(outcome).toEqual({ kind: "refused", error: DUTY_CHANGED_SINCE });
      expect(await keptOf(db, counsellor.id)).toEqual([
        { days: [2], changedBy: colleague.id, changedAt: FIRST },
      ]);
    });
  });

  it("refuses a save made on a list drawn before the first save of that Konselor, or with no proper time", async () => {
    await inTestDatabase(async (db) => {
      const { head, counsellor } = await twoAccounts(db);
      for (const seen of [FIRST.toISOString(), 7]) {
        const outcome = await saveDuty(db, head, {
          accountId: counsellor.id,
          days: [1],
          seen,
        });
        expect(outcome).toEqual({ kind: "refused", error: DUTY_CHANGED_SINCE });
      }
      expect(await keptOf(db, counsellor.id)).toEqual([]);
    });
  });

  it("refuses days that are not Senin to Jumat", async () => {
    await inTestDatabase(async (db) => {
      const { head, counsellor } = await twoAccounts(db);
      for (const days of [[0], [6], [1, "2"], "1", null]) {
        const outcome = await saveDuty(db, head, {
          accountId: counsellor.id,
          days,
          seen: null,
        });
        expect(outcome).toEqual({ kind: "refused", error: DAYS_NOT_VALID });
      }
      expect(await keptOf(db, counsellor.id)).toEqual([]);
    });
  });

  it("refuses an account that is not a Konselor now, a deleted one, and an id that is none", async () => {
    await inTestDatabase(async (db) => {
      const { head, counsellor } = await twoAccounts(db);
      const staff = await addAccount(db, "Pegawai Uji Simpan", ["upk_staff"]);
      await db
        .update(accounts)
        .set({ deletedAt: FIRST })
        .where(eq(accounts.id, counsellor.id));

      for (const accountId of [staff.id, counsellor.id, "bukan-id", 7]) {
        const outcome = await saveDuty(db, head, {
          accountId,
          days: [1],
          seen: null,
        });
        expect(outcome).toEqual({ kind: "refused", error: NOT_A_COUNSELLOR });
      }
      expect(await keptOf(db, staff.id)).toEqual([]);
    });
  });

  it("refuses every role but Kepala Unit, Konselor among them, saving nothing", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor } = await twoAccounts(db);
      for (const role of ROLE_IDS.filter((role) => role !== "head_of_unit")) {
        const outcome = await saveDuty(
          db,
          { ...counsellor, roles: [role] },
          {
            accountId: counsellor.id,
            days: [1],
            seen: null,
          },
        );
        expect(outcome).toEqual({ kind: "refused", error: DUTY_NOT_ALLOWED });
      }
      expect(await keptOf(db, counsellor.id)).toEqual([]);
    });
  });
});
