// Sample Tahun akademik of this file: 3177 to 3177.
// Sample NIMs of this file: 9982150200 to 9982150299.
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import {
  ALREADY_CLOSED,
  CLOSE_NOT_ALLOWED,
  closeFollowUp,
  MARK_NOT_FOUND,
} from "./close-follow-up";
import { OWN_RECORD } from "./own-record";
import {
  addFileViolation,
  addTestMark,
  marksOf,
  violationById,
} from "./test-follow-ups";
import {
  addViolationActor,
  addViolationSetting,
  linesOf,
} from "./test-violations";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 18 October.
const NOW = new Date("3177-10-18T03:00:00Z");

/** Ani has a violation marked not carried out, and one without a mark. */
async function setUp(db: Database) {
  const setting = await addViolationSetting(db, 3177, "Prodi Uji Tutup", [
    "9982150201",
    "9982150202",
    "9982150203",
    "9982150204",
    "9982150205",
  ]);
  const [ani = ""] = setting.residents;
  const ki = await addViolationActor(db, "KI Uji Tutup", ["bam_compliance"]);
  const marked = await addFileViolation(db, ani, ki.id, "3177-10-09", "C-1");
  const unmarked = await addFileViolation(db, ani, ki.id, "3177-10-09", "C-2");
  await addTestMark(db, marked, ki.id, "3177-10-11");
  return { ani, marked, unmarked };
}

describe("closeFollowUp", () => {
  it.each(["bam_compliance", "bam_kabid_sisfo", "dorm_manager"] as RoleId[])(
    "lets %s close the mark, with who, when and a line in the log, and changes nothing else of the violation",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { marked } = await setUp(db);
        const actor = await addViolationActor(db, "Penutup Uji", [role]);
        const before = await violationById(db, marked);

        expect(await closeFollowUp(db, actor, marked, NOW)).toEqual({
          ok: true,
          value: null,
        });

        expect(await marksOf(db, marked)).toMatchObject([
          { heldDay: "3177-10-11", closedBy: actor.id, closedAt: NOW },
        ]);
        expect(await linesOf(db, marked)).toMatchObject([
          { action: "follow_up_done", changedBy: actor.id },
        ]);
        expect(await violationById(db, marked)).toEqual(before);
      });
    },
  );

  it("closes once: the second press finds it closed", async () => {
    await inTestDatabase(async (db) => {
      const { marked } = await setUp(db);
      const actor = await addViolationActor(db, "Pengelola Uji", [
        "dorm_manager",
      ]);
      await closeFollowUp(db, actor, marked, NOW);

      expect(await closeFollowUp(db, actor, marked, NOW)).toEqual(
        ALREADY_CLOSED,
      );
      expect(await linesOf(db, marked)).toHaveLength(1);
    });
  });

  it("refuses every other role, and the mark stays open", async () => {
    await inTestDatabase(async (db) => {
      const { ani, marked } = await setUp(db);
      for (const role of ["bam_bphk", "head_of_unit", "student"] as const) {
        const studentId = role === "student" ? ani : null;
        const actor = await addViolationActor(db, "Lain", [role], studentId);

        expect(await closeFollowUp(db, actor, marked, NOW)).toEqual(
          CLOSE_NOT_ALLOWED,
        );
      }
      expect(await marksOf(db, marked)).toMatchObject([{ closedAt: null }]);
    });
  });

  it("refuses a BAM - KI member on their own violation", async () => {
    await inTestDatabase(async (db) => {
      const { ani, marked } = await setUp(db);
      const own = await addViolationActor(
        db,
        "Ani KI",
        ["student", "bam_compliance"],
        ani,
      );

      expect(await closeFollowUp(db, own, marked, NOW)).toEqual(OWN_RECORD);
      expect(await marksOf(db, marked)).toMatchObject([{ closedAt: null }]);
    });
  });

  it("does not find a violation without a mark, or what is no key", async () => {
    await inTestDatabase(async (db) => {
      const { unmarked } = await setUp(db);
      const actor = await addViolationActor(db, "Pengelola Uji", [
        "dorm_manager",
      ]);

      for (const sent of [unmarked, crypto.randomUUID(), "x", null]) {
        expect(await closeFollowUp(db, actor, sent, NOW)).toEqual(
          MARK_NOT_FOUND,
        );
      }
    });
  });
});
