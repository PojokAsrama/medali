// Sample Tahun akademik of this file: 3151 to 3151.
// Sample NIMs of this file: 9982020000 to 9982020099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormViolationTypes } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { saveViolations } from "./save-violations";
import {
  addViolationActor,
  addViolationSetting,
  linesOf,
  sentList,
  sentRow,
  startingTypeId,
  violationsUnder,
} from "./test-violations";
import {
  ANNOUNCED_BEFORE_DAY,
  DAY_IN_FUTURE,
  NEEDS_TYPE,
  NOT_FOR_YOURSELF,
} from "./violation-input";
import {
  LIST_ALREADY_SENT,
  NOT_ALLOWED_TO_RECORD,
  NOT_RESIDENTS,
  TYPES_NOT_OFFERED,
} from "./violation-messages";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October 3151.
const MOMENT = new Date("3151-10-12T03:00:00Z");
const TODAY = "3151-10-12";

function setUp(db: Database) {
  return addViolationSetting(db, 3151, "Prodi Uji Simpan Pelanggaran", [
    "9982020001",
    "9982020002",
    "9982020003",
    "9982020004",
    "9982020005",
  ]);
}

function bam(db: Database, studentId: string | null = null) {
  return addViolationActor(db, "BAM Uji Simpan", ["bam_compliance"], studentId);
}

describe("saveViolations", () => {
  it("keeps each row in the dorm its resident lives in, as the work of the actor, with a line in the log for each", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const key = crypto.randomUUID();
      const [ani = "", bea = ""] = setting.residents;
      const hewan = await startingTypeId(db, "Membawa hewan peliharaan");

      const saved = await saveViolations(
        db,
        actor,
        key,
        sentList(TODAY, [
          sentRow(ani, setting.typeId),
          sentRow(setting.otherDorm, setting.typeId, {
            punishment: "other",
            otherPunishment: "Menyapu aula",
          }),
          sentRow(bea, hewan),
        ]),
        MOMENT,
      );

      expect(saved).toEqual({
        ok: true,
        value: { count: 3, announcedAt: new Date("3151-10-12T14:00:00Z") },
      });
      const kept = await violationsUnder(db, key);
      expect(kept.map((row) => [row.studentId, row.dorm])).toEqual(
        expect.arrayContaining([
          [ani, "cipta_bakti"],
          [setting.otherDorm, "dana_rakca"],
          [bea, "cipta_bakti"],
        ]),
      );
      expect(
        kept.map((row) => [row.studentId, row.typeId, row.reason, row.points]),
      ).toEqual(
        expect.arrayContaining([
          [ani, setting.typeId, "Terlambat apel dan/atau pengecekan", 1],
          [bea, hewan, "Membawa hewan peliharaan", 15],
        ]),
      );
      for (const row of kept) {
        expect(row.enteredBy).toBe(actor.id);
        expect(row.enteredAt).toEqual(MOMENT);
        expect(row.cancelledAt).toBeNull();
        const lines = await linesOf(db, row.id);
        expect(lines.map((line) => [line.action, line.changedBy])).toEqual([
          ["entered", actor.id],
        ]);
      }
    });
  });

  it.each([
    "bam_bphk",
    "bam_compliance",
    "bam_spiritual",
    "bam_catering",
    "bam_arts_sports",
    "bam_health",
  ] as RoleId[])("lets %s record", async (role) => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await addViolationActor(db, "BAM Uji", [role]);

      const saved = await saveViolations(
        db,
        actor,
        crypto.randomUUID(),
        sentList(TODAY, [sentRow(setting.residents[0] ?? "", setting.typeId)]),
        MOMENT,
      );

      expect(saved.ok).toBe(true);
    });
  });

  it.each([
    "dorm_manager",
    "head_of_unit",
    "bam_household",
    "director",
    "student",
  ] as RoleId[])(
    "refuses a hand-made list of %s, keeping nothing",
    async (role) => {
      await inTestDatabase(async (db) => {
        const setting = await setUp(db);
        const actor = await addViolationActor(db, "Bukan BAM Uji", [role]);
        const key = crypto.randomUUID();

        const saved = await saveViolations(
          db,
          actor,
          key,
          sentList(TODAY, [
            sentRow(setting.residents[0] ?? "", setting.typeId),
          ]),
          MOMENT,
        );

        expect(saved).toEqual(NOT_ALLOWED_TO_RECORD);
        expect(await violationsUnder(db, key)).toEqual([]);
      });
    },
  );

  it("refuses a hand-made row for the BAM member's own student, keeping nothing of the list", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const [ani = "", bea = ""] = setting.residents;
      const actor = await bam(db, ani);
      const key = crypto.randomUUID();

      const saved = await saveViolations(
        db,
        actor,
        key,
        sentList(TODAY, [
          sentRow(bea, setting.typeId),
          sentRow(ani, setting.typeId),
        ]),
        MOMENT,
      );

      expect(saved).toEqual({ ok: false, error: NOT_FOR_YOURSELF });
      expect(await violationsUnder(db, key)).toEqual([]);
    });
  });

  it("refuses a student who lives in no dorm, keeping nothing of the list", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const key = crypto.randomUUID();

      const saved = await saveViolations(
        db,
        actor,
        key,
        sentList(TODAY, [
          sentRow(setting.residents[0] ?? "", setting.typeId),
          sentRow(setting.outsider, setting.typeId),
        ]),
        MOMENT,
      );

      expect(saved).toEqual(NOT_RESIDENTS);
      expect(await violationsUnder(db, key)).toEqual([]);
    });
  });

  it("refuses a violation day in the future, an announcement before the violation day, and typed words in place of a type", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const row = sentRow(setting.residents[0] ?? "", setting.typeId);

      const lists = [
        [sentList("3151-10-13", [row]), DAY_IN_FUTURE],
        [
          sentList(TODAY, [row], { announceDay: "3151-10-11" }),
          ANNOUNCED_BEFORE_DAY,
        ],
        [
          sentList(TODAY, [{ ...row, typeId: "Terlambat apel pagi" }]),
          NEEDS_TYPE,
        ],
      ] as const;
      for (const [list, error] of lists) {
        const key = crypto.randomUUID();
        expect(await saveViolations(db, actor, key, list, MOMENT)).toEqual({
          ok: false,
          error,
        });
        expect(await violationsUnder(db, key)).toEqual([]);
      }
    });
  });

  it("refuses a type that is off or not in the list, keeping nothing of the list", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const hewan = await startingTypeId(db, "Membawa hewan peliharaan");
      await db
        .update(dormViolationTypes)
        .set({ active: false })
        .where(eq(dormViolationTypes.id, hewan));
      const [ani = "", bea = ""] = setting.residents;

      for (const typeId of [hewan, crypto.randomUUID()]) {
        const key = crypto.randomUUID();
        const list = sentList(TODAY, [
          sentRow(ani, setting.typeId),
          sentRow(bea, typeId),
        ]);
        expect(await saveViolations(db, actor, key, list, MOMENT)).toEqual(
          TYPES_NOT_OFFERED,
        );
        expect(await violationsUnder(db, key)).toEqual([]);
      }
    });
  });

  it("keeps the points of the moment it was recorded when the points of its type change later", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const key = crypto.randomUUID();
      const list = sentList(TODAY, [
        sentRow(setting.residents[0] ?? "", setting.typeId),
      ]);
      await saveViolations(db, actor, key, list, MOMENT);

      await db
        .update(dormViolationTypes)
        .set({ points: 9 })
        .where(eq(dormViolationTypes.id, setting.typeId));

      const [kept] = await violationsUnder(db, key);
      expect(kept?.points).toBe(1);
    });
  });

  it("answers a list sent again as the first time, keeping it once", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const key = crypto.randomUUID();
      const list = sentList(TODAY, [
        sentRow(setting.residents[0] ?? "", setting.typeId),
        sentRow(setting.residents[1] ?? "", setting.typeId),
      ]);

      const first = await saveViolations(db, actor, key, list, MOMENT);
      const second = await saveViolations(db, actor, key, list, MOMENT);

      expect(second).toEqual(first);
      expect(await violationsUnder(db, key)).toHaveLength(2);
    });
  });

  it("refuses a list sent again under its key with other content or by another account", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const other = await addViolationActor(db, "BAM Lain Uji", ["bam_bphk"]);
      const key = crypto.randomUUID();
      const row = sentRow(setting.residents[0] ?? "", setting.typeId);
      await saveViolations(db, actor, key, sentList(TODAY, [row]), MOMENT);

      const hewan = await startingTypeId(db, "Membawa hewan peliharaan");
      const changed = sentList(TODAY, [{ ...row, typeId: hewan }]);
      expect(await saveViolations(db, actor, key, changed, MOMENT)).toEqual(
        LIST_ALREADY_SENT,
      );
      expect(
        await saveViolations(db, other, key, sentList(TODAY, [row]), MOMENT),
      ).toEqual(LIST_ALREADY_SENT);
      expect(await violationsUnder(db, key)).toHaveLength(1);
    });
  });

  it("refuses a list sent again with another announcement hour, keeping the first hour", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const key = crypto.randomUUID();
      const row = sentRow(setting.residents[0] ?? "", setting.typeId);
      await saveViolations(db, actor, key, sentList(TODAY, [row]), MOMENT);

      const later = sentList(TODAY, [row], { announceTime: "22:00" });
      expect(await saveViolations(db, actor, key, later, MOMENT)).toEqual(
        LIST_ALREADY_SENT,
      );
      const kept = await violationsUnder(db, key);
      expect(kept.map((each) => each.announcedAt)).toEqual([
        new Date("3151-10-12T14:00:00Z"),
      ]);
    });
  });

  it("answers a second press that lands just after the announcement hour as the first", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const key = crypto.randomUUID();
      const list = sentList(TODAY, [
        sentRow(setting.residents[0] ?? "", setting.typeId),
      ]);
      const justBefore = new Date("3151-10-12T13:59:59Z");
      const justAfter = new Date("3151-10-12T14:00:01Z");

      const first = await saveViolations(db, actor, key, list, justBefore);
      const second = await saveViolations(db, actor, key, list, justAfter);

      expect(second).toEqual(first);
      expect(await violationsUnder(db, key)).toHaveLength(1);
    });
  });

  it("answers a list sent again as the first time when both hours had passed at their saves", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await bam(db);
      const key = crypto.randomUUID();
      const row = sentRow(setting.residents[0] ?? "", setting.typeId);
      const passed = sentList(TODAY, [row], { announceTime: "08:00" });
      const first = await saveViolations(db, actor, key, passed, MOMENT);

      const alsoPassed = sentList(TODAY, [row], { announceTime: "09:00" });
      const aMinuteLater = new Date(MOMENT.getTime() + 60_000);
      expect(
        await saveViolations(db, actor, key, alsoPassed, aMinuteLater),
      ).toEqual(first);
      expect(await violationsUnder(db, key)).toHaveLength(1);
    });
  });
});
