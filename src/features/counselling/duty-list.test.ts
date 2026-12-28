import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { accountRoles, accounts, counsellorDuties } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readDutyChoices, readDutyList } from "./duty-list";

const inTestDatabase = withTestDatabase();

const MOMENT = new Date("2026-12-01T03:00:00Z");

async function addAccount(
  db: Database,
  name: string,
  roles: RoleId[],
  title: string | null = null,
): Promise<AccountForAccess> {
  const [account] = await db
    .insert(accounts)
    .values({ name, title })
    .returning({ id: accounts.id });
  if (!account) throw new Error("The account was not added.");
  for (const role of roles) {
    await db.insert(accountRoles).values({ accountId: account.id, role });
  }
  return { id: account.id, roles, studyProgramId: null, studentId: null };
}

async function listOf(db: Database, actor: AccountForAccess, ids: string[]) {
  const list = await readDutyList(db, actor);
  if (!list) throw new Error("The list was not read.");
  return {
    ...list,
    rows: list.rows.filter((row) => ids.includes(row.accountId)),
  };
}

describe("Konselor yang bertugas", () => {
  it("lists every Konselor by name, with the days kept and who changed them, or none when never set", async () => {
    await inTestDatabase(async (db) => {
      const head = await addAccount(
        db,
        "Kepala Uji Bertugas",
        ["head_of_unit"],
        "M.Si.",
      );
      const zaki = await addAccount(db, "Zaki Uji Bertugas", ["counsellor"]);
      const ayu = await addAccount(
        db,
        "Ayu Uji Bertugas",
        ["counsellor", "upk_staff"],
        "M.Psi.",
      );
      await db.insert(counsellorDuties).values({
        accountId: ayu.id,
        days: [4, 2],
        changedBy: head.id,
        changedAt: MOMENT,
      });

      const list = await listOf(db, head, [zaki.id, ayu.id, head.id]);

      expect(list.maySet).toBe(true);
      expect(list.rows).toEqual([
        {
          accountId: ayu.id,
          name: "Ayu Uji Bertugas, M.Psi.",
          days: [2, 4],
          changedBy: "Kepala Uji Bertugas, M.Si.",
          changedAt: MOMENT,
        },
        {
          accountId: zaki.id,
          name: "Zaki Uji Bertugas",
          days: [],
          changedBy: null,
          changedAt: null,
        },
      ]);
    });
  });

  it("leaves out an account without the role Konselor now, and a deleted one, and keeps the days for when the role comes back", async () => {
    await inTestDatabase(async (db) => {
      const head = await addAccount(db, "Kepala Uji Bertugas", [
        "head_of_unit",
      ]);
      const former = await addAccount(db, "Mantan Uji Bertugas", ["upk_staff"]);
      const gone = await addAccount(db, "Terhapus Uji Bertugas", [
        "counsellor",
      ]);
      await db
        .update(accounts)
        .set({ deletedAt: MOMENT })
        .where(eq(accounts.id, gone.id));
      await db.insert(counsellorDuties).values({
        accountId: former.id,
        days: [1],
        changedBy: head.id,
        changedAt: MOMENT,
      });
      const ids = [former.id, gone.id];

      expect((await listOf(db, head, ids)).rows).toEqual([]);

      await db
        .insert(accountRoles)
        .values({ accountId: former.id, role: "counsellor" });
      expect((await listOf(db, head, ids)).rows.map((row) => row.days)).toEqual(
        [[1]],
      );
    });
  });

  it("lets Konselor read it without setting it, and reads nothing for any other role", async () => {
    await inTestDatabase(async (db) => {
      const counsellor = await addAccount(db, "Konselor Uji Bertugas", [
        "counsellor",
      ]);
      expect((await listOf(db, counsellor, [counsellor.id])).maySet).toBe(
        false,
      );

      for (const role of [
        "student",
        "director",
        "mentor",
        "upk_staff",
      ] as const) {
        const other = { ...counsellor, roles: [role] };
        expect(await readDutyList(db, other)).toBeNull();
      }
    });
  });
});

describe("the Konselor a student may pick", () => {
  it("are those with the role now and a day on duty, by name, with the days and nothing else", async () => {
    await inTestDatabase(async (db) => {
      const head = await addAccount(db, "Kepala Uji Pilih", ["head_of_unit"]);
      const student = { ...head, roles: ["student" as const] };
      const zaki = await addAccount(
        db,
        "Zaki Uji Pilih",
        ["counsellor"],
        "M.Psi.",
      );
      const ayu = await addAccount(db, "Ayu Uji Pilih", ["counsellor"]);
      const idle = await addAccount(db, "Idle Uji Pilih", ["counsellor"]);
      const former = await addAccount(db, "Mantan Uji Pilih", ["upk_staff"]);
      for (const [account, days] of [
        [zaki, [5, 1]],
        [ayu, [3]],
        [idle, []],
        [former, [2]],
      ] as const) {
        await db.insert(counsellorDuties).values({
          accountId: account.id,
          days: [...days],
          changedBy: head.id,
          changedAt: MOMENT,
        });
      }
      const ids = [zaki.id, ayu.id, idle.id, former.id];

      const choices = (await readDutyChoices(db, student)).filter((each) =>
        ids.includes(each.id),
      );

      expect(choices).toEqual([
        { id: ayu.id, name: "Ayu Uji Pilih", days: [3] },
        { id: zaki.id, name: "Zaki Uji Pilih, M.Psi.", days: [1, 5] },
      ]);
      expect(await readDutyChoices(db, head)).toEqual([]);
    });
  });
});
