// Sample Tahun akademik of this file: 7810 to 7810.
// Sample NIMs of this file: 9990090100 to 9990090199.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormViolations } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readAppealInbox } from "./appeal-inbox";
import { OWN_RECORD } from "./own-record";
import { readOwnRecord } from "./own-violations";
import { reduceViolations } from "./reduce-violations";
import { REDUCED_NOT_FOUND } from "./reduction-messages";
import {
  ALREADY_REMOVED,
  COUNTED_IN_LETTER,
  REDUCED_NOT_REMOVED,
  REMOVAL_TOO_LATE,
  REMOVE_NOT_ALLOWED,
  REMOVED_NOT_FOUND,
} from "./removal-messages";
import { REMOVAL_REASON_TOO_SHORT } from "./removal-rules";
import { readRemovableIds, removeViolation } from "./remove-violation";
import { readStaffViolations } from "./staff-violations";
import { EVERYONE } from "./test-records";
import {
  addTestAppeal,
  addTestViolation,
  addViolationActor,
  addViolationSetting,
  linesOf,
} from "./test-violations";
import {
  addTestLetter,
  addTestViolations,
  issuedBy,
  periodIdOf,
} from "./test-warnings";
import { readStaffViolationParams } from "./violation-address";
import { readAnnouncement } from "./violation-announcement";
import { readWarningCalls } from "./warning-calls";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 8 October 7810.
const NOW = new Date("7810-10-08T03:00:00Z");
const REASON = "Salah memilih mahasiswa.";
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Ani has 7 counted violations, one a day from 1 October, each announced
 * at 21:00, so she is called for SP 1. Cici has one announced at 06:00
 * today. All of them were entered by BAM - BPHK.
 */
async function setUp(db: Database) {
  const setting = await addViolationSetting(db, 7810, "Prodi Uji Hapus", [
    "9990090101",
    "9990090102",
    "9990090103",
    "9990090104",
    "9990090105",
  ]);
  const [ani = "", bea = "", cici = ""] = setting.residents;
  const recorder = await addViolationActor(db, "BAM Uji Hapus", ["bam_bphk"]);
  const ki = await addViolationActor(db, "BAM KI Uji Hapus", [
    "bam_compliance",
  ]);
  const aniIds = await addTestViolations(db, ani, recorder.id, 7, "7810-10-01");
  const today = await addTestViolation(db, cici, recorder.id, "7810-10-08", {
    announcedAt: new Date("7810-10-08T06:00:00+07:00"),
    enteredAt: new Date("7810-10-08T05:00:00+07:00"),
  });
  return { ani, bea, cici, recorder, ki, aniIds, today };
}

function remove(
  db: Database,
  actor: AccountForAccess,
  violationId: unknown,
  now: Date = NOW,
  reason: unknown = REASON,
) {
  return removeViolation(db, actor, { violationId, reason }, now);
}

async function markOf(db: Database, id: string) {
  const [found] = await db
    .select()
    .from(dormViolations)
    .where(eq(dormViolations.id, id));
  return found;
}

describe("removeViolation", () => {
  it("lets the one who entered it remove it on the day of its announcement, marked with the reason, who and when, never erased, with a line in the log", async () => {
    await inTestDatabase(async (db) => {
      const { recorder, today } = await setUp(db);

      expect(await remove(db, recorder, today)).toEqual({
        ok: true,
        value: "7810-10-08",
      });

      expect(await markOf(db, today)).toMatchObject({
        removedBy: recorder.id,
        removedAt: NOW,
        removalReason: REASON,
      });
      const lines = await linesOf(db, today);
      expect(lines.map((line) => [line.action, line.changedBy])).toEqual([
        ["removed", recorder.id],
      ]);
    });
  });

  it("takes the violation out of Pengumuman pelanggaran, the count, the rekap and the resident's own record", async () => {
    await inTestDatabase(async (db) => {
      const { ani, ki, aniIds } = await setUp(db);
      const last = aniIds[6] ?? "";
      const resident = await addViolationActor(
        db,
        "Ani Uji Hapus",
        ["student"],
        ani,
      );
      const params = { ...readStaffViolationParams({}), studentId: ani };
      const ownParams = { periodId: null, page: 1 };
      const ownBefore = await readOwnRecord(db, resident, ownParams, NOW);

      expect(await remove(db, ki, last)).toMatchObject({ ok: true });

      const announcement = await readAnnouncement(
        db,
        EVERYONE,
        NOW,
        "7810-10-07",
        1,
      );
      expect(announcement.rows.map((row) => row.id)).not.toContain(last);
      const board = await readStaffViolations(
        db,
        EVERYONE,
        params,
        NOW,
        true,
        true,
      );
      const rekapRow = board.rekap.rows.find((row) => row.studentId === ani);
      expect(rekapRow?.escalated).toBe(6);
      expect(board.student?.rows.map((row) => row.id)).not.toContain(last);
      const own = await readOwnRecord(db, resident, ownParams, NOW);
      if (own.kind !== "shown" || ownBefore.kind !== "shown") {
        throw new Error("The own record was not shown.");
      }
      expect(ownBefore.history.rows.map((row) => row.id)).toContain(last);
      expect(own.history.rows.map((row) => row.id)).not.toContain(last);
      expect(own.recorded).toBe(6);
    });
  });

  it("ends the call for SP 1 once the count falls under it, as Kurangi does", async () => {
    await inTestDatabase(async (db) => {
      const { ani, ki, aniIds } = await setUp(db);
      const called = (calls: Awaited<ReturnType<typeof readWarningCalls>>) =>
        calls.calls.map((call) => call.studentId);

      const before = await readWarningCalls(db, EVERYONE, NOW, 1);
      await remove(db, ki, aniIds[0]);
      const after = await readWarningCalls(db, EVERYONE, NOW, 1);

      expect(called(before)).toContain(ani);
      expect(called(after)).not.toContain(ani);
    });
  });

  it("takes a waiting appeal of the violation out of Advokasi masuk", async () => {
    await inTestDatabase(async (db) => {
      const { recorder, today } = await setUp(db);
      const appealId = await addTestAppeal(db, today, {
        sentAt: new Date("7810-10-08T07:00:00+07:00"),
      });
      const before = await readAppealInbox(db, EVERYONE, 1);

      await remove(db, recorder, today);

      const after = await readAppealInbox(db, EVERYONE, 1);
      expect(before.cards.map((card) => card.id)).toContain(appealId);
      expect(after.cards.map((card) => card.id)).not.toContain(appealId);
      expect(after.waiting).toBe(before.waiting - 1);
    });
  });

  it("removes a violation pressed twice once, and refuses the second", async () => {
    await inTestDatabase(async (db) => {
      const { recorder, today } = await setUp(db);

      await remove(db, recorder, today);
      expect(await remove(db, recorder, today)).toEqual(ALREADY_REMOVED);

      expect(await linesOf(db, today)).toHaveLength(1);
    });
  });

  it("refuses a reduced violation, and a removed one is no longer reduced", async () => {
    await inTestDatabase(async (db) => {
      const { ani, ki, aniIds } = await setUp(db);
      const [first = "", second = ""] = aniIds;
      const manager = await addViolationActor(db, "Pengelola Uji Hapus", [
        "dorm_manager",
      ]);
      const reduceOne = (id: string) =>
        reduceViolations(
          db,
          manager,
          { studentId: ani, violationIds: [id], reason: REASON },
          NOW,
        );
      await reduceOne(first);

      expect(await remove(db, ki, first)).toEqual(REDUCED_NOT_REMOVED);
      expect((await markOf(db, first))?.removedAt).toBeNull();
      await remove(db, ki, second);
      expect(await reduceOne(second)).toEqual(REDUCED_NOT_FOUND);
    });
  });

  it("refuses the one who entered it from the next day on, and another recorder", async () => {
    await inTestDatabase(async (db) => {
      const { recorder, today, aniIds } = await setUp(db);
      const other = await addViolationActor(db, "BAM Lain Uji Hapus", [
        "bam_spiritual",
      ]);
      const nextDay = new Date("7810-10-08T17:00:00Z");

      expect(await remove(db, recorder, aniIds[6])).toEqual(REMOVAL_TOO_LATE);
      expect(await remove(db, recorder, today, nextDay)).toEqual(
        REMOVAL_TOO_LATE,
      );
      expect(await remove(db, other, today)).toEqual(REMOVE_NOT_ALLOWED);
      expect((await markOf(db, today))?.removedAt).toBeNull();
      expect(await linesOf(db, today)).toHaveLength(0);
    });
  });

  it.each<RoleId>(["bam_compliance", "bam_kabid_sisfo"])(
    "lets %s remove it up to 7 days after its announcement, and refuses after",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { aniIds } = await setUp(db);
        const [first = "", second = ""] = aniIds;
        const remover = await addViolationActor(db, "BAM Uji Tujuh Hari", [
          role,
        ]);
        const firstAnnounced = new Date("7810-10-01T21:00:00+07:00");
        const secondAnnounced = new Date("7810-10-02T21:00:00+07:00");

        expect(
          await remove(
            db,
            remover,
            first,
            new Date(firstAnnounced.getTime() + 7 * DAY_MS + 1),
          ),
        ).toEqual(REMOVAL_TOO_LATE);
        expect(
          await remove(
            db,
            remover,
            second,
            new Date(secondAnnounced.getTime() + 7 * DAY_MS),
          ),
        ).toMatchObject({ ok: true });
      });
    },
  );

  it.each<RoleId>(["dorm_manager", "head_of_unit", "bam_household", "student"])(
    "refuses a hand-made removal of %s",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { today } = await setUp(db);
        const actor = await addViolationActor(db, "Bukan BAM Uji Hapus", [
          role,
        ]);

        expect(await remove(db, actor, today)).toEqual(REMOVE_NOT_ALLOWED);
        expect((await markOf(db, today))?.removedAt).toBeNull();
      });
    },
  );

  it("refuses a BAM - KI who is the resident their own violation", async () => {
    await inTestDatabase(async (db) => {
      const { cici, today } = await setUp(db);
      const own = await addViolationActor(
        db,
        "Cici KI Uji Hapus",
        ["student", "bam_compliance"],
        cici,
      );

      expect(await remove(db, own, today)).toEqual(OWN_RECORD);
      expect(await remove(db, own, today.toUpperCase())).toEqual(OWN_RECORD);
    });
  });

  it("refuses a violation not announced yet, one that is not there, and a reason under 5 letters", async () => {
    await inTestDatabase(async (db) => {
      const { bea, recorder, ki, today } = await setUp(db);
      const waiting = await addTestViolation(
        db,
        bea,
        recorder.id,
        "7810-10-08",
      );

      expect(await remove(db, ki, waiting)).toEqual(REMOVED_NOT_FOUND);
      expect(await remove(db, ki, crypto.randomUUID())).toEqual(
        REMOVED_NOT_FOUND,
      );
      expect(await remove(db, ki, "x")).toEqual(REMOVED_NOT_FOUND);
      expect(await remove(db, ki, today, NOW, " abcd ")).toEqual({
        ok: false,
        error: REMOVAL_REASON_TOO_SHORT,
      });
      expect((await markOf(db, today))?.removedAt).toBeNull();
    });
  });
});

describe("readRemovableIds", () => {
  it("gives the rows where Hapus (salah input) shows: what the account may remove now, never a reduced one", async () => {
    await inTestDatabase(async (db) => {
      const { ani, recorder, ki, aniIds, today } = await setUp(db);
      const manager = await addViolationActor(db, "Pengelola Uji Tombol", [
        "dorm_manager",
      ]);
      const [first = ""] = aniIds;
      await reduceViolations(
        db,
        manager,
        { studentId: ani, violationIds: [first], reason: REASON },
        NOW,
      );
      const all = [...aniIds, today];

      expect(await readRemovableIds(db, recorder, all, NOW)).toEqual([today]);
      expect((await readRemovableIds(db, ki, all, NOW)).sort()).toEqual(
        [...aniIds.slice(1), today].sort(),
      );
      expect(await readRemovableIds(db, manager, all, NOW)).toEqual([]);
    });
  });
});

describe("Riwayat penghapusan", () => {
  it("lists the removed violations of the semester with the student, the reason, who and when, only for those who read it", async () => {
    await inTestDatabase(async (db) => {
      const { ki, aniIds } = await setUp(db);
      const [first = ""] = aniIds;
      await remove(db, ki, first);
      const params = readStaffViolationParams({});
      const board = (withRemovals: boolean) =>
        readStaffViolations(
          db,
          EVERYONE,
          params,
          NOW,
          withRemovals,
          withRemovals,
          withRemovals,
        );

      const reader = await board(true);
      const bam = await board(false);

      expect(reader.removals?.matching).toBe(1);
      expect(reader.removals?.rows).toEqual([
        expect.objectContaining({
          id: first,
          name: "Ani Uji Pelanggaran",
          day: "7810-10-01",
          reason: "Terlambat apel pagi",
          removalReason: REASON,
          removedBy: "BAM KI Uji Hapus",
          removedAt: NOW,
        }),
      ]);
      expect(bam.removals).toBeNull();
    });
  });
});

describe("removeViolation with an SP issued", () => {
  it("refuses a violation counted in an SP issued in its semester, and not one that went up after it", async () => {
    await inTestDatabase(async (db) => {
      const { ani, ki, aniIds } = await setUp(db);
      const manager = await addViolationActor(db, "Pengelola Uji SP Hapus", [
        "dorm_manager",
      ]);
      // 08:00 on campus today: Ani's seven violations had gone up by then.
      const issuedAt = new Date("7810-10-08T08:00:00+07:00");
      await addTestLetter(db, {
        studentId: ani,
        periodId: await periodIdOf(db, 7810),
        level: 1,
        ...issuedBy(manager.id, issuedAt),
      });
      // Announced at 06:00 today, so it went up at 09:00, after the SP.
      const later = await addTestViolation(db, ani, ki.id, "7810-10-08", {
        announcedAt: new Date("7810-10-08T06:00:00+07:00"),
        enteredAt: new Date("7810-10-08T05:00:00+07:00"),
      });
      const [first = ""] = aniIds;

      expect(await readRemovableIds(db, ki, [first, later], NOW)).toEqual([
        later,
      ]);
      expect(await remove(db, ki, first)).toEqual(COUNTED_IN_LETTER);
      expect((await markOf(db, first))?.removedAt).toBeNull();
      expect(await linesOf(db, first)).toHaveLength(0);
      expect(await remove(db, ki, later)).toMatchObject({ ok: true });
    });
  });
});
