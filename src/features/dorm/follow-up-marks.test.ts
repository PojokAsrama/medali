// Sample Tahun akademik of this file: 3181 to 3181.
// Sample NIMs of this file: 9982150300 to 9982150399.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { readOwnViolations } from "./own-violations";
import { addFileViolation, addTestMark } from "./test-follow-ups";
import { addViolationActor, addViolationSetting } from "./test-violations";
import { readOwnViolationParams } from "./violation-address";
import { readStaffAnnouncement } from "./violation-announcement";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October.
const NOW = new Date("3181-10-12T03:00:00Z");
const CLOSED_AT = new Date("3181-10-12T02:00:00Z");
const OPEN = { heldDay: "3181-10-11", closedAt: null };

/**
 * Ani has an open mark on a violation of 5 October, Bea a closed one on
 * a violation of 9 October, and Cici, of that day too, none.
 */
async function setUp(db: Database) {
  const setting = await addViolationSetting(db, 3181, "Prodi Uji Tanda", [
    "9982150301",
    "9982150302",
    "9982150303",
    "9982150304",
    "9982150305",
  ]);
  const [ani = "", bea = "", cici = ""] = setting.residents;
  const ki = await addViolationActor(db, "KI Uji Tanda", ["bam_compliance"]);
  const first = await addFileViolation(db, ani, ki.id, "3181-10-05", "U-1");
  const second = await addFileViolation(db, bea, ki.id, "3181-10-09", "U-2");
  await addFileViolation(db, cici, ki.id, "3181-10-09", "U-3");
  await addTestMark(db, first, ki.id, OPEN.heldDay);
  await addTestMark(db, second, ki.id, OPEN.heldDay, {
    closedBy: ki.id,
    closedAt: CLOSED_AT,
  });
  return { ani, bea, first, ki };
}

describe("the follow-ups not carried out", () => {
  it("show to staff on a day of the announcement, open and closed", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);

      const shown = await readStaffAnnouncement(
        db,
        undefined,
        NOW,
        "3181-10-09",
        1,
      );

      expect(shown).toMatchObject({ openFollowUps: 1, showsOpen: false });
      expect(shown.rows.map((row) => [row.name, row.followUp])).toEqual([
        ["Bea Uji Pelanggaran", { heldDay: OPEN.heldDay, closedAt: CLOSED_AT }],
        ["Cici Uji Pelanggaran", null],
      ]);
    });
  });

  it("are the only rows of the filter, of any day, without the closed ones", async () => {
    await inTestDatabase(async (db) => {
      const { first } = await setUp(db);

      const shown = await readStaffAnnouncement(db, undefined, NOW, "belum", 1);

      expect(shown).toMatchObject({ day: null, matching: 1, showsOpen: true });
      expect(shown.rows.map((row) => row.id)).toEqual([first]);
    });
  });

  it("show to the student on their own violations, and not in the announcement of the dorm", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await setUp(db);
      const student = await addViolationActor(db, "Ani", ["student"], ani);

      const own = await readOwnViolations(
        db,
        student,
        readOwnViolationParams({ tgl: "3181-10-05" }),
        NOW,
      );

      if (own.kind !== "shown") throw new Error("The record was refused.");
      expect(own.history.rows.map((row) => row.followUp)).toEqual([OPEN]);
      expect(own.announcement.rows.map((row) => row.followUp)).toEqual([null]);
    });
  });
});
