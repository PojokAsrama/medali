// Sample Tahun akademik of this file: 3179 to 3179.
// Sample NIMs of this file: 9982150900 to 9982150999.
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { CLEARED_BEFORE, NOT_IN_MEDALI, OWN_CLEARING } from "./clearing-file";
import { previewClearingFile } from "./clearing-file-check";
import { CLEAR_NOT_ALLOWED } from "./clearing-messages";
import { saveClearingFile } from "./save-clearing-file";
import { NOTHING_TO_SAVE } from "./save-violation-file";
import { addFileViolation, violationById } from "./test-follow-ups";
import {
  addTestViolation,
  addViolationActor,
  addViolationSetting,
  linesOf,
} from "./test-violations";
import { previewViolationFile } from "./violation-file-check";
import { VIOLATION_FILE_COLUMNS } from "./violation-file-columns";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October.
const NOW = new Date("3179-10-12T03:00:00Z");

function csv(titles: string, lines: string[]) {
  return {
    name: "berkas-uji.csv",
    bytes: new TextEncoder().encode([titles, ...lines].join("\n")),
  };
}

const ACCEPTED = csv("id_bam,diterima_pada", [
  "A-1,3179-10-10 20:15",
  "A-2,3179-10-10 20:15",
  "A-9,3179-10-10 20:15",
]);

/** Ani and Bea each have a violation of a file of BAM, on 9 October. */
async function setUp(db: Database, role: RoleId = "bam_compliance") {
  const setting = await addViolationSetting(db, 3179, "Prodi Uji Putih CSV", [
    "9982150901",
    "9982150902",
    "9982150903",
    "9982150904",
    "9982150905",
  ]);
  const [ani = "", bea = ""] = setting.residents;
  const actor = await addViolationActor(db, "Petugas Uji CSV", [role]);
  const add = (student: string, bamId: string) =>
    addFileViolation(db, student, actor.id, "3179-10-09", bamId);
  return {
    ani,
    actor,
    first: await add(ani, "A-1"),
    second: await add(bea, "A-2"),
  };
}

describe("saveClearingFile", () => {
  it.each(["dorm_manager", "bam_compliance", "bam_kabid_sisfo"] as RoleId[])(
    "lets %s clear the violation of every ready row, with when BAM accepted it as the reason and a line in the log",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { actor, first, second } = await setUp(db, role);

        const preview = await previewClearingFile(db, actor, ACCEPTED, NOW);
        expect(preview).toMatchObject({
          ok: true,
          value: {
            ready: 2,
            firstSkipped: [{ nim: "A-9", reason: NOT_IN_MEDALI }],
          },
        });
        expect(await linesOf(db, first)).toEqual([]);

        expect(await saveClearingFile(db, actor, ACCEPTED, NOW)).toEqual({
          ok: true,
          value: 2,
        });

        for (const id of [first, second]) {
          const row = await violationById(db, id);
          expect(row).toMatchObject({ clearedBy: actor.id, clearedAt: NOW });
          expect(row?.clearingReason).toContain("Advokasi diterima di BAM");
          expect(await linesOf(db, id)).toMatchObject([
            { action: "cleared", clearingReason: row?.clearingReason },
          ]);
        }
      });
    },
  );

  it("clears nothing twice when the same file is sent again", async () => {
    await inTestDatabase(async (db) => {
      const { actor, first } = await setUp(db);
      await saveClearingFile(db, actor, ACCEPTED, NOW);

      expect(await saveClearingFile(db, actor, ACCEPTED, NOW)).toEqual(
        NOTHING_TO_SAVE,
      );
      const again = await previewClearingFile(db, actor, ACCEPTED, NOW);
      expect(again.ok && again.value.firstSkipped[0]?.reason).toBe(
        CLEARED_BEFORE,
      );
      expect(await linesOf(db, first)).toHaveLength(1);
    });
  });

  it("skips the violation of the account's own student", async () => {
    await inTestDatabase(async (db) => {
      const { ani, first, second } = await setUp(db);
      const self = await addViolationActor(
        db,
        "KI Uji Sendiri CSV",
        ["bam_compliance"],
        ani,
      );
      const preview = await previewClearingFile(db, self, ACCEPTED, NOW);
      expect(preview.ok && preview.value.firstSkipped[0]?.reason).toBe(
        OWN_CLEARING,
      );
      expect(await saveClearingFile(db, self, ACCEPTED, NOW)).toEqual({
        ok: true,
        value: 1,
      });
      expect((await violationById(db, first))?.clearedAt).toBeNull();
      expect((await violationById(db, second))?.clearedAt).toEqual(NOW);
    });
  });

  it.each(["head_of_unit", "bam_bphk", "student"] as RoleId[])(
    "refuses %s before the file is read",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { first } = await setUp(db);
        const other = await addViolationActor(db, "Peran Uji CSV", [role]);
        expect(await previewClearingFile(db, other, ACCEPTED, NOW)).toEqual(
          CLEAR_NOT_ALLOWED,
        );
        expect(await saveClearingFile(db, other, ACCEPTED, NOW)).toEqual(
          CLEAR_NOT_ALLOWED,
        );
        expect(await linesOf(db, first)).toEqual([]);
      });
    },
  );
});

describe("an old violation file uploaded again", () => {
  it("skips a cleared violation, so it does not come back", async () => {
    await inTestDatabase(async (db) => {
      const { actor, ani } = await setUp(db);
      await addTestViolation(db, ani, actor.id, "3179-10-08");
      await saveClearingFile(db, actor, ACCEPTED, NOW);
      const cells: Record<string, string> = {
        id_bam: "A-1",
        kode_jenis: "r_apel",
        diumumkan: "3179-10-09 21:00",
        nim: "9982150901",
        tanggal: "3179-10-09",
        poin: "2",
        tindak_lanjut: "TKS",
      };
      const titles = VIOLATION_FILE_COLUMNS.map((column) => column.title);
      const line = titles.map((title) => cells[title] ?? "").join(",");

      const preview = await previewViolationFile(
        db,
        actor,
        csv(titles.join(","), [line]),
        NOW,
      );

      expect(preview).toMatchObject({ ok: true, value: { ready: 0 } });
      expect(preview.ok && preview.value.firstSkipped[0]?.reason).toContain(
        "Sudah",
      );
    });
  });
});
