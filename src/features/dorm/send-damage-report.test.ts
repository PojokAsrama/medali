// Sample Tahun akademik of this file: 2981 to 2981.
// Sample NIMs of this file: 9938610000 to 9938610099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { dormDamagePhotos, dormDamageReports } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { type MemoryStore, memoryStore } from "@/files/memory-store";
import { DAMAGE_NOT_ALLOWED, DAMAGE_SENT } from "./damage-words";
import { addDamageSetting, makeAssetStaff } from "./test-damage";

const inTestDatabase = withTestDatabase();

function setUp(db: Database, store: MemoryStore) {
  return addDamageSetting(
    db,
    store,
    {
      year: 2981,
      program: "Prodi Uji Rusak",
      nims: ["9938610001", "9938610002"],
    },
    "R201",
  );
}

describe("sendDamageReport", () => {
  it("keeps the report as open with the sender and the server's time", async () => {
    await inTestDatabase(async (db) => {
      const { first, report } = await setUp(db, memoryStore());

      const sent = await report(first, { placeKind: "room", room: "R201" });

      expect(sent).toEqual({ ok: true, value: DAMAGE_SENT });
      const [row] = await db.select().from(dormDamageReports);
      expect(row).toMatchObject({
        status: "open",
        dorm: "cipta_bakti",
        reportedBy: first.studentId,
      });
      expect(await db.select().from(dormDamagePhotos)).toHaveLength(1);
    });
  });

  it("refuses the same asset at the same place while it is open, and says where", async () => {
    await inTestDatabase(async (db) => {
      const store = memoryStore();
      const { first, second, report } = await setUp(db, store);
      await report(first, { asset: "Lainnya", otherAsset: "Kipas angin" });

      const again = await report(second, {
        area: "ruang   JEMUR",
        asset: "Lainnya",
        otherAsset: " kipas  ANGIN",
      });

      expect(again).toMatchObject({
        ok: false,
        error: expect.stringContaining("Lantai 2, Ruang jemur"),
      });
      expect(store.files.size).toBe(1);
    });
  });

  it("takes the same damage again once it is repaired", async () => {
    await inTestDatabase(async (db) => {
      const { first, report } = await setUp(db, memoryStore());
      await report(first);
      await db
        .update(dormDamageReports)
        .set({ status: "repaired" })
        .where(eq(dormDamageReports.reportedBy, first.studentId));

      expect((await report(first)).ok).toBe(true);
    });
  });

  it("answers the same when one report is sent twice", async () => {
    await inTestDatabase(async (db) => {
      const { first, report } = await setUp(db, memoryStore());
      const key = crypto.randomUUID();
      await report(first, {}, key);

      expect(await report(first, {}, key)).toEqual({
        ok: true,
        value: DAMAGE_SENT,
      });
    });
  });

  it("refuses a room that is not on the floor", async () => {
    await inTestDatabase(async (db) => {
      const { first, report } = await setUp(db, memoryStore());

      const sent = await report(first, {
        floor: "3",
        placeKind: "room",
        room: "R201",
      });

      expect(sent.ok).toBe(false);
    });
  });

  it("sends an outside report only to asset staff of the dorm", async () => {
    await inTestDatabase(async (db) => {
      const { first, second, report } = await setUp(db, memoryStore());
      const outside = {
        floor: "outside",
        area: "Parkiran",
        receiver: second.studentId,
      };
      expect((await report(first, outside)).ok).toBe(false);

      await makeAssetStaff(db, second.studentId);

      expect((await report(first, outside)).ok).toBe(true);
    });
  });

  it("refuses an account that is not a student who reports", async () => {
    await inTestDatabase(async (db) => {
      const { first, report } = await setUp(db, memoryStore());

      const sent = await report({ ...first, roles: ["dorm_manager"] });

      expect(sent).toEqual(DAMAGE_NOT_ALLOWED);
    });
  });
});
