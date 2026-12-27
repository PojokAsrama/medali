// Sample Tahun akademik of this file: 3178 to 3178.
// Sample NIMs of this file: 9982150700 to 9982150799.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormViolations } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  clearViolation,
  readClearableIds,
  undoClearing,
} from "./clear-violation";
import { readClearedAfter } from "./cleared-in-letters";
import {
  ALREADY_CLEARED,
  CLEAR_NOT_ALLOWED,
  CLEARED_NOT_FOUND,
  CLEARING_ALREADY_UNDONE,
  ONLY_FROM_FILE,
  REDUCED_NOT_CLEARED,
} from "./clearing-messages";
import { OWN_RECORD } from "./own-record";
import { readOwnRecord } from "./own-violations";
import { reduceViolations } from "./reduce-violations";
import { CLEARED_NOT_REMOVED } from "./removal-messages";
import { REMOVAL_REASON_TOO_SHORT } from "./removal-rules";
import { removeViolation } from "./remove-violation";
import { readStaffViolations } from "./staff-violations";
import { addFileViolation, violationById } from "./test-follow-ups";
import { EVERYONE } from "./test-records";
import {
  addTestViolation,
  addViolationActor,
  addViolationSetting,
  linesOf,
} from "./test-violations";
import { readStaffViolationParams } from "./violation-address";
import { readWarningCalls } from "./warning-calls";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 20 October, when all violations of setUp count.
const NOW = new Date("3178-10-20T03:00:00Z");
const REASON = "Advokasi diterima BAM pada 13 Oktober.";
const CLEARERS: RoleId[] = [
  "dorm_manager",
  "bam_compliance",
  "bam_kabid_sisfo",
];

/** Ani has 7 violations from files, 5 points each, so she is called for SP 1. Bea has one from the form. */
async function setUp(db: Database, role: RoleId = "bam_compliance") {
  const setting = await addViolationSetting(db, 3178, "Prodi Uji Pemutihan", [
    "9982150701",
    "9982150702",
    "9982150703",
    "9982150704",
    "9982150705",
  ]);
  const [ani = "", bea = ""] = setting.residents;
  const actor = await addViolationActor(db, "Petugas Uji Pemutihan", [role]);
  const ids: string[] = [];
  for (let day = 1; day <= 7; day++) {
    ids.push(
      await addFileViolation(db, ani, actor.id, `3178-10-0${day}`, `P-${day}`, {
        typeId: setting.typeId,
        points: 5,
      }),
    );
  }
  const form = await addTestViolation(db, bea, actor.id, "3178-10-02", {
    typeId: setting.typeId,
    points: 5,
  });
  return { ani, bea, actor, ids, first: ids[0] ?? "", form };
}

function clear(
  db: Database,
  actor: AccountForAccess,
  violationId: unknown,
  reason: unknown = REASON,
) {
  return clearViolation(db, actor, { violationId, reason }, NOW);
}

function board(db: Database, studentId: string | null = null) {
  const params = { ...readStaffViolationParams({}), studentId };
  return readStaffViolations(db, EVERYONE, params, NOW, true, true, true, true);
}

describe("clearViolation", () => {
  it.each(CLEARERS)(
    "lets %s clear one from a file, marked with the reason, who and when, with a line in the log",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { actor, first } = await setUp(db, role);

        expect(await clear(db, actor, first)).toEqual({
          ok: true,
          value: "3178-10-01",
        });

        expect(await violationById(db, first)).toMatchObject({
          clearedBy: actor.id,
          clearedAt: NOW,
          clearingReason: REASON,
          bamId: "P-1",
          removedAt: null,
        });
        expect(await linesOf(db, first)).toMatchObject([
          { action: "cleared", changedBy: actor.id, clearingReason: REASON },
        ]);
      });
    },
  );

  it("takes its points out of the recap, the zone and the call for an SP, and it out of the announcement; the box of the student still shows it", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actor, first } = await setUp(db);
      const called = await readWarningCalls(db, EVERYONE, NOW, 1);
      expect(called.calls.map((call) => call.studentId)).toContain(ani);
      const before = await board(db);
      expect(before.rekap.rows).toContainEqual(
        expect.objectContaining({ studentId: ani, escalated: 7, points: 35 }),
      );

      await clear(db, actor, first);

      const after = await board(db, ani);
      expect(after.rekap.rows).toContainEqual(
        expect.objectContaining({ studentId: ani, escalated: 6, points: 30 }),
      );
      expect(after.numbers.escalated).toBe(before.numbers.escalated - 1);
      expect(after.announcement.days.map((each) => each.day)).not.toContain(
        "3178-10-01",
      );
      const shown = after.student?.rows.find((row) => row.id === first);
      expect(shown).toMatchObject({ cleared: true });
      expect(JSON.stringify(after.student)).not.toContain(REASON);
      expect(after.clearings?.rows).toMatchObject([
        {
          id: first,
          clearingReason: REASON,
          clearedBy: "Petugas Uji Pemutihan",
        },
      ]);
      const calls = await readWarningCalls(db, EVERYONE, NOW, 1);
      expect(calls.calls.map((call) => call.studentId)).not.toContain(ani);
    });
  });

  it("shows the resident Diputihkan among Advokasi diterima, never the reason", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actor, first } = await setUp(db);
      await clear(db, actor, first);

      const resident = await addViolationActor(
        db,
        "Penghuni Uji Pemutihan",
        ["student"],
        ani,
      );

      const own = await readOwnRecord(
        db,
        resident,
        { periodId: null, page: 1 },
        NOW,
      );

      if (own.kind !== "shown") throw new Error("It was refused.");
      expect(own).toMatchObject({ points: 30, accepted: 1 });
      expect(own.history.rows.find((row) => row.id === first)).toMatchObject({
        cleared: true,
      });
      expect(JSON.stringify(own)).not.toContain(REASON);
    });
  });

  it("refuses the account's own violation, one from the form, one reduced, and a second time", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actor, ids, first, form } = await setUp(db);
      const self = await addViolationActor(
        db,
        "KI Uji Sendiri",
        ["bam_compliance"],
        ani,
      );
      const [, second = ""] = ids;
      await db
        .update(dormViolations)
        .set({
          reducedBy: actor.id,
          reducedAt: NOW,
          reductionReason: "Hasil klarifikasi diterima",
        })
        .where(eq(dormViolations.id, second));

      expect(await clear(db, self, first)).toEqual(OWN_RECORD);
      expect(await clear(db, actor, form)).toEqual(ONLY_FROM_FILE);
      expect(await clear(db, actor, second)).toEqual(REDUCED_NOT_CLEARED);
      expect((await clear(db, actor, first)).ok).toBe(true);
      expect(await clear(db, actor, first)).toEqual(ALREADY_CLEARED);
      expect(await undoClearing(db, self, first)).toEqual(OWN_RECORD);
      expect(await linesOf(db, first)).toHaveLength(1);
      expect(await readClearableIds(db, self, ids, NOW)).toEqual([]);
      expect(
        (await readClearableIds(db, actor, [...ids, form], NOW)).sort(),
      ).toEqual(ids.slice(2).sort());
    });
  });

  it("refuses a key that is no violation and a reason too short, and changes nothing", async () => {
    await inTestDatabase(async (db) => {
      const { actor, first } = await setUp(db);
      expect(await clear(db, actor, "bukan-kunci")).toEqual(CLEARED_NOT_FOUND);
      expect(await clear(db, actor, crypto.randomUUID())).toEqual(
        CLEARED_NOT_FOUND,
      );
      expect(await clear(db, actor, first, "ya")).toEqual({
        ok: false,
        error: REMOVAL_REASON_TOO_SHORT,
      });
      expect(await linesOf(db, first)).toEqual([]);
    });
  });

  it.each(["head_of_unit", "bam_bphk", "bam_spiritual", "student"] as RoleId[])(
    "refuses %s to clear and to undo",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { actor, first } = await setUp(db);
        const other = await addViolationActor(db, "Peran Uji Lain", [role]);
        expect(await clear(db, other, first)).toEqual(CLEAR_NOT_ALLOWED);
        await clear(db, actor, first);
        expect(await undoClearing(db, other, first)).toEqual(CLEAR_NOT_ALLOWED);
        expect(await readClearableIds(db, other, [first], NOW)).toEqual([]);
      });
    },
  );

  it("is not reduced or removed once cleared", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actor, first } = await setUp(db, "dorm_manager");
      const ki = await addViolationActor(db, "KI Uji Hapus Putih", [
        "bam_compliance",
      ]);
      await clear(db, actor, first);
      const reduced = await reduceViolations(
        db,
        actor,
        {
          studentId: ani,
          violationIds: [first],
          reason: "Hasil klarifikasi diterima",
        },
        NOW,
      );
      expect(reduced.ok).toBe(false);
      expect(
        await removeViolation(
          db,
          ki,
          { violationId: first, reason: "Salah memilih mahasiswa." },
          NOW,
        ),
      ).toEqual(CLEARED_NOT_REMOVED);
    });
  });
});

describe("undoClearing", () => {
  it("makes it count again, and keeps who, when and why in the log", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actor, first } = await setUp(db);
      await clear(db, actor, first);

      expect(await undoClearing(db, actor, first)).toEqual({
        ok: true,
        value: null,
      });

      expect(await violationById(db, first)).toMatchObject({
        clearedBy: null,
        clearedAt: null,
        clearingReason: "",
      });
      const lines = await linesOf(db, first);
      expect(lines.map((line) => line.action).sort()).toEqual([
        "cleared",
        "clearing_undone",
      ]);
      expect(lines.every((line) => line.clearingReason === REASON)).toBe(true);
      expect((await board(db)).rekap.rows).toContainEqual(
        expect.objectContaining({ studentId: ani, points: 35 }),
      );
      expect(await undoClearing(db, actor, first)).toEqual(
        CLEARING_ALREADY_UNDONE,
      );
    });
  });
});

describe("readClearedAfter", () => {
  it("counts under an SP the violations it counted that were cleared after it was issued", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actor, ids, first } = await setUp(db);
      await clear(db, actor, first);
      await clear(db, actor, ids[6]);
      const days = { from: "3178-08-01", before: null };
      const amountAt = (issuedAt: Date) =>
        readClearedAfter(db, days, ani, issuedAt);

      // The first counts from 3 October, the seventh from 9 October.
      expect(await amountAt(new Date("3178-10-02T16:59:59Z"))).toBe(0);
      expect(await amountAt(new Date("3178-10-02T17:00:00Z"))).toBe(1);
      expect(await amountAt(new Date("3178-10-10T03:00:00Z"))).toBe(2);
      expect(await amountAt(new Date("3178-10-21T03:00:00Z"))).toBe(0);
    });
  });
});
