// Sample Tahun akademik of this file: 2983 to 2983.
// Sample NIMs of this file: 9938680000 to 9938680099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { dormDamageReports } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { readDamageList } from "./damage-list";
import { addDamageSetting, makeAssetStaff } from "./test-damage";

const inTestDatabase = withTestDatabase();
const DAY = "2983-10-13";

function account(
  roles: ("student" | "bam_asset" | "dorm_manager")[],
  id: string | null,
) {
  return { id: "uji", roles, studyProgramId: null, studentId: id };
}

function setUp(db: Database) {
  return addDamageSetting(
    db,
    memoryStore(),
    {
      year: 2983,
      program: "Prodi Uji Daftar Rusak",
      nims: ["9938680001", "9938680002"],
    },
    "R203",
  );
}

describe("readDamageList", () => {
  it("puts what asset staff are responsible for first", async () => {
    await inTestDatabase(async (db) => {
      const { first, second, report } = await setUp(db);
      await makeAssetStaff(db, second.studentId);
      await report(first, {
        floor: "outside",
        area: "Parkiran",
        receiver: second.studentId,
      });
      await report(first, { asset: "Lampu" });

      const list = await readDamageList(
        db,
        account(["student", "bam_asset"], second.studentId),
        DAY,
        1,
      );

      expect(list.cards).toHaveLength(2);
      expect(list.cards.every((card) => card.isMine)).toBe(true);
      expect(list.cards[0]?.responsible).toHaveLength(1);
    });
  });

  it("puts an outside report received by someone else below their own", async () => {
    await inTestDatabase(async (db) => {
      const { first, second, report } = await setUp(db);
      await makeAssetStaff(db, first.studentId);
      await makeAssetStaff(db, second.studentId);
      await report(first, {
        floor: "outside",
        area: "Parkiran",
        receiver: first.studentId,
      });
      await report(first, { asset: "Lampu" });

      const list = await readDamageList(
        db,
        account(["student", "bam_asset"], second.studentId),
        DAY,
        1,
      );

      expect(list.cards.map((card) => card.isMine)).toEqual([true, false]);
    });
  });

  it("leaves cancelled reports out, also for Pengelola Asrama", async () => {
    await inTestDatabase(async (db) => {
      const { first, report } = await setUp(db);
      await report(first);
      await db
        .update(dormDamageReports)
        .set({ status: "cancelled" })
        .where(eq(dormDamageReports.reportedBy, first.studentId));

      const list = await readDamageList(
        db,
        account(["dorm_manager"], null),
        DAY,
        1,
      );

      expect(list.cards).toEqual([]);
    });
  });

  it("shows a resident the reports of their own dorm only", async () => {
    await inTestDatabase(async (db) => {
      const { first, second, report } = await setUp(db);
      await report(first);
      const reader = account(["student"], second.studentId);
      expect((await readDamageList(db, reader, DAY, 1)).cards).toHaveLength(1);

      await db.update(dormDamageReports).set({ dorm: "dana_rakca" });

      expect((await readDamageList(db, reader, DAY, 1)).cards).toEqual([]);
    });
  });
});
