// Sample Tahun akademik of this file: 3175 to 3175.
// Sample NIMs of this file: 9982150100 to 9982150199.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { MARKED_BEFORE, UNKNOWN_VIOLATION } from "./follow-up-file";
import { previewFollowUpFile } from "./follow-up-file-check";
import { saveFollowUpFile } from "./save-follow-up-file";
import { NOTHING_TO_SAVE } from "./save-violation-file";
import { addFileViolation, marksOf, violationById } from "./test-follow-ups";
import {
  addViolationActor,
  addViolationSetting,
  linesOf,
} from "./test-violations";
import { NOT_ALLOWED_TO_UPLOAD } from "./violation-file-check";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October.
const NOW = new Date("3175-10-12T03:00:00Z");

function fileOf(...lines: string[]) {
  const titles = "id_bam,nim,tindak_lanjut,tanggal_laksana,status";
  return {
    name: "tindak-lanjut-mingguan.csv",
    bytes: new TextEncoder().encode([titles, ...lines].join("\n")),
  };
}

const WEEKLY = fileOf(
  "T-1,9982150101,TKS,3175-10-11,belum",
  "T-2,9982150102,TKS,3175-10-11,belum",
  "T-9,9982150101,TKS,3175-10-11,belum",
);

/** Ani and Bea each have a TKS violation of a file of BAM, on 9 October. */
async function setUp(db: Database, role: RoleId = "bam_compliance") {
  const setting = await addViolationSetting(db, 3175, "Prodi Uji Mingguan", [
    "9982150101",
    "9982150102",
    "9982150103",
    "9982150104",
    "9982150105",
  ]);
  const [ani = "", bea = ""] = setting.residents;
  const actor = await addViolationActor(db, "KI Uji Mingguan", [role]);
  const add = (student: string, bamId: string) =>
    addFileViolation(db, student, actor.id, "3175-10-09", bamId);
  return {
    ani,
    actor,
    first: await add(ani, "T-1"),
    second: await add(bea, "T-2"),
  };
}

describe("saveFollowUpFile", () => {
  it.each(["bam_compliance", "bam_kabid_sisfo"] as RoleId[])(
    "lets %s mark the violation of every ready row, with who, when and a line in the log, and changes nothing else of it",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { actor, first, second } = await setUp(db, role);
        const before = await violationById(db, first);

        const saved = await saveFollowUpFile(db, actor, WEEKLY, NOW);

        expect(saved).toEqual({ ok: true, value: 2 });
        for (const id of [first, second]) {
          expect(await marksOf(db, id)).toMatchObject([
            {
              heldDay: "3175-10-11",
              enteredBy: actor.id,
              enteredAt: NOW,
              closedBy: null,
              closedAt: null,
            },
          ]);
          expect(await linesOf(db, id)).toMatchObject([
            { action: "follow_up_missed", changedBy: actor.id },
          ]);
        }
        expect(await violationById(db, first)).toEqual(before);
      });
    },
  );

  it("marks nothing twice when a file is sent again, and says so in the preview", async () => {
    await inTestDatabase(async (db) => {
      const { actor, first } = await setUp(db);
      await saveFollowUpFile(db, actor, WEEKLY, NOW);

      expect(await saveFollowUpFile(db, actor, WEEKLY, NOW)).toEqual(
        NOTHING_TO_SAVE,
      );
      const preview = await previewFollowUpFile(db, actor, WEEKLY, NOW);
      expect(preview).toMatchObject({
        ok: true,
        value: {
          ready: 0,
          skipped: 3,
          firstSkipped: [
            { row: 2, reason: MARKED_BEFORE },
            { row: 3, reason: MARKED_BEFORE },
            { row: 4, reason: UNKNOWN_VIOLATION },
          ],
        },
      });
      expect(await marksOf(db, first)).toHaveLength(1);
      expect(await linesOf(db, first)).toHaveLength(1);
    });
  });

  it("does not know a violation that was removed", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actor } = await setUp(db);
      await addFileViolation(db, ani, actor.id, "3175-10-09", "T-3", {
        removedBy: actor.id,
        removedAt: NOW,
        removalReason: "Salah memilih mahasiswa",
      });
      const file = fileOf("T-3,9982150101,TKS,3175-10-11,belum");

      expect(await previewFollowUpFile(db, actor, file, NOW)).toMatchObject({
        value: { firstSkipped: [{ reason: UNKNOWN_VIOLATION }] },
      });
    });
  });

  it("does not know a violation of a removed student", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actor } = await setUp(db);
      await db
        .update(students)
        .set({ deletedAt: NOW })
        .where(eq(students.id, ani));
      const file = fileOf("T-1,9982150101,TKS,3175-10-11,belum");

      expect(await previewFollowUpFile(db, actor, file, NOW)).toMatchObject({
        value: { firstSkipped: [{ reason: UNKNOWN_VIOLATION }] },
      });
    });
  });

  it("refuses the preview and the save of any other role, and marks nothing", async () => {
    await inTestDatabase(async (db) => {
      const { first } = await setUp(db);
      for (const role of ["bam_bphk", "dorm_manager", "student"] as const) {
        const other = await addViolationActor(db, "Lain Uji", [role]);

        expect(await previewFollowUpFile(db, other, WEEKLY, NOW)).toEqual(
          NOT_ALLOWED_TO_UPLOAD,
        );
        expect(await saveFollowUpFile(db, other, WEEKLY, NOW)).toEqual(
          NOT_ALLOWED_TO_UPLOAD,
        );
      }
      expect(await marksOf(db, first)).toEqual([]);
    });
  });
});
