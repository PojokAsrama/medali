// Sample Tahun akademik of this file: 2984 to 2984.
// Sample NIMs of this file: 9938690000 to 9938690099.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { dormDamageReports } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { type MemoryStore, memoryStore } from "@/files/memory-store";
import { cancelDamageReport } from "./cancel-damage-report";
import {
  DAMAGE_CLOSED,
  DAMAGE_NOT_ALLOWED,
  DAMAGE_NOT_FOUND,
} from "./damage-words";
import { sendDamageRepair } from "./send-damage-repair";
import { addDamageSetting, damagePhoto, makeAssetStaff } from "./test-damage";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();
const AT = new Date("2984-10-13T10:00:00+07:00");

/** A reported damage, with the second resident as asset staff of the dorm. */
async function setUp(db: Database, store: MemoryStore) {
  const { first, second, report } = await addDamageSetting(
    db,
    store,
    {
      year: 2984,
      program: "Prodi Uji Tutup Rusak",
      nims: ["9938690001", "9938690002"],
    },
    "R204",
  );
  await makeAssetStaff(db, second.studentId);
  const reportId = crypto.randomUUID();
  await report(first, {}, reportId);
  const staff = { ...second, roles: ["student", "bam_asset"] as const };
  const repair = (actor: typeof first | typeof staff) =>
    sendDamageRepair(
      db,
      store,
      { studentId: actor.studentId, roles: [...actor.roles] },
      reportId,
      crypto.randomUUID(),
      damagePhoto(),
      AT,
    );
  return { first, second, reportId, staff, repair };
}

const statusOf = async (db: Database) =>
  (await db.select().from(dormDamageReports))[0]?.status;

describe("sendDamageRepair", () => {
  it("closes the report for asset staff of the dorm, once", async () => {
    await inTestDatabase(async (db) => {
      const store = memoryStore();
      const { staff, repair } = await setUp(db, store);

      expect((await repair(staff)).ok).toBe(true);
      expect(await statusOf(db)).toBe("repaired");
      expect(await repair(staff)).toEqual(DAMAGE_CLOSED);
      expect(store.files.size).toBe(2);
    });
  });

  it("refuses a resident and asset staff of another dorm", async () => {
    await inTestDatabase(async (db) => {
      const { first, staff, repair } = await setUp(db, memoryStore());

      expect(await repair(first)).toEqual(DAMAGE_NOT_ALLOWED);
      await db.update(dormDamageReports).set({ dorm: "dana_rakca" });
      expect(await repair(staff)).toEqual(DAMAGE_NOT_FOUND);
    });
  });
});

describe("cancelDamageReport", () => {
  it("lets the reporter cancel, and keeps the row", async () => {
    await inTestDatabase(async (db) => {
      const { first, reportId } = await setUp(db, memoryStore());
      const actor = await addTestActor(db, "Pelapor Uji", ["student"]);
      const own = { ...actor, studentId: first.studentId };

      expect((await cancelDamageReport(db, own, reportId, AT)).ok).toBe(true);
      expect(await statusOf(db)).toBe("cancelled");
    });
  });

  it("refuses another resident and takes Kabid Sisfo", async () => {
    await inTestDatabase(async (db) => {
      const { second, reportId } = await setUp(db, memoryStore());
      const actor = await addTestActor(db, "Kabid Uji", ["bam_kabid_sisfo"]);
      const other = {
        id: actor.id,
        roles: ["student" as const],
        studentId: second.studentId,
      };

      expect(await cancelDamageReport(db, other, reportId, AT)).toEqual(
        DAMAGE_NOT_ALLOWED,
      );
      const kabid = { ...actor, studentId: null };
      expect((await cancelDamageReport(db, kabid, reportId, AT)).ok).toBe(true);
    });
  });
});
