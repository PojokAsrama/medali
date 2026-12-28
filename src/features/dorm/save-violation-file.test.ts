// Sample Tahun akademik of this file: 3171 to 3171.
// Sample NIMs of this file: 9982150000 to 9982150099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  dormViolations,
  dormViolationTypes,
  dormViolationUploads,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  FILE_ALREADY_SENT,
  NOTHING_TO_SAVE,
  saveViolationFile,
} from "./save-violation-file";
import {
  addViolationActor,
  addViolationSetting,
  linesOf,
} from "./test-violations";
import { NOT_ALLOWED_TO_UPLOAD } from "./violation-file-check";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October 3171.
const NOW = new Date("3171-10-12T03:00:00Z");

const TITLES = "id_bam,nim,kode_jenis,tanggal,diumumkan,poin,tindak_lanjut";

function setUp(db: Database) {
  return addViolationSetting(db, 3171, "Prodi Uji Simpan Berkas", [
    "9982150001",
    "9982150002",
    "9982150003",
    "9982150004",
    "9982150005",
  ]);
}

function ki(db: Database, role: RoleId = "bam_compliance") {
  return addViolationActor(db, "KI Uji Simpan Berkas", [role]);
}

function fileOf(...lines: string[]) {
  return {
    name: "pelanggaran-harian.csv",
    bytes: new TextEncoder().encode([TITLES, ...lines].join("\n")),
  };
}

const DAILY = fileOf(
  "L-1,9982150001,r_apel,3171-10-12,3171-10-12 21:00,5,TKS",
  "L-2,9982150004,s_tamu,3171-10-10,3171-10-10 19:30,15,UPK",
  "L-3,9982150005,r_apel,3171-10-12,3171-10-12 21:00,5,TKS",
);

function uploaded(db: Database, uploadId: string) {
  return db
    .select()
    .from(dormViolations)
    .where(eq(dormViolations.uploadId, uploadId))
    .orderBy(dormViolations.bamId);
}

describe("saveViolationFile", () => {
  it.each(["bam_compliance", "bam_kabid_sisfo"] as RoleId[])(
    "lets %s keep every ready row as one upload, each with its type, dorm, hour and a line in the log",
    async (role) => {
      await inTestDatabase(async (db) => {
        const setting = await setUp(db);
        const actor = await ki(db, role);
        const key = crypto.randomUUID();

        const saved = await saveViolationFile(db, actor, key, DAILY, NOW);

        expect(saved).toEqual({ ok: true, value: { saved: 2 } });
        const [upload] = await db
          .select()
          .from(dormViolationUploads)
          .where(eq(dormViolationUploads.id, key));
        expect(upload).toMatchObject({
          fileName: "pelanggaran-harian.csv",
          enteredBy: actor.id,
          enteredAt: NOW,
        });
        const rows = await uploaded(db, key);
        expect(rows).toHaveLength(2);
        expect(rows[0]).toMatchObject({
          bamId: "L-1",
          batchId: key,
          studentId: setting.residents[0],
          dorm: "cipta_bakti",
          day: "3171-10-12",
          reason: "Tidak mengikuti apel dan/atau pengecekan",
          points: 5,
          punishment: "tks",
          otherPunishment: "",
          announcedAt: new Date("3171-10-12T14:00:00Z"),
          enteredBy: actor.id,
          enteredAt: NOW,
        });
        expect(rows[1]).toMatchObject({
          bamId: "L-2",
          studentId: setting.otherDorm,
          dorm: "dana_rakca",
          points: 15,
          punishment: "other",
          otherPunishment: "Ditindaklanjuti UPK",
          // An hour in the past is kept as it is, so the row goes up at once.
          announcedAt: new Date("3171-10-10T12:30:00Z"),
        });
        for (const row of rows) {
          const lines = await linesOf(db, row.id);
          expect(lines).toMatchObject([
            { changedBy: actor.id, action: "entered" },
          ]);
        }
      });
    },
  );

  it("keeps the points and the hukuman of the file, not those of the type, also once the type changes", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      const actor = await ki(db);
      const key = crypto.randomUUID();
      const file = fileOf(
        "L-1,9982150001,r_apel,3171-10-12,3171-10-12 09:00,7,Binsik",
      );

      await saveViolationFile(db, actor, key, file, NOW);
      await db
        .update(dormViolationTypes)
        .set({ points: 30, followUp: "upk" })
        .where(eq(dormViolationTypes.code, "r_apel"));

      expect(await uploaded(db, key)).toMatchObject([
        { points: 7, punishment: "direct_action", otherPunishment: "" },
      ]);
    });
  });

  it("skips an id_bam saved before and saves the rest, as a weekly file over a daily one does", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      const actor = await ki(db);
      await saveViolationFile(db, actor, crypto.randomUUID(), DAILY, NOW);
      const weekly = fileOf(
        "L-1,9982150001,r_apel,3171-10-12,3171-10-12 21:00,5,TKS",
        "L-4,9982150002,t_apel,3171-10-11,3171-10-11 21:00,1,Binsik",
      );
      const key = crypto.randomUUID();

      const saved = await saveViolationFile(db, actor, key, weekly, NOW);

      expect(saved).toEqual({ ok: true, value: { saved: 1 } });
      expect((await uploaded(db, key)).map((row) => row.bamId)).toEqual([
        "L-4",
      ]);
    });
  });

  it("takes an id_bam again once its violation was removed", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      const actor = await ki(db);
      const first = crypto.randomUUID();
      await saveViolationFile(db, actor, first, DAILY, NOW);
      await db
        .update(dormViolations)
        .set({
          removedBy: actor.id,
          removedAt: NOW,
          removalReason: "Salah input berkas",
        })
        .where(eq(dormViolations.bamId, "L-2"));

      const again = crypto.randomUUID();
      const saved = await saveViolationFile(db, actor, again, DAILY, NOW);

      expect(saved).toEqual({ ok: true, value: { saved: 1 } });
      expect((await uploaded(db, again)).map((row) => row.bamId)).toEqual([
        "L-2",
      ]);
    });
  });

  it("answers a second press with the same key as the first, and saves once", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      const actor = await ki(db);
      const key = crypto.randomUUID();

      const first = await saveViolationFile(db, actor, key, DAILY, NOW);
      const second = await saveViolationFile(db, actor, key, DAILY, NOW);

      expect(first).toEqual({ ok: true, value: { saved: 2 } });
      expect(second).toEqual({ ok: true, value: { saved: 2 } });
      expect(await uploaded(db, key)).toHaveLength(2);
    });
  });

  it("refuses the same key with another file or from another account, and saves nothing more", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      const actor = await ki(db);
      const other = await addViolationActor(db, "Sisfo Uji Simpan Berkas", [
        "bam_kabid_sisfo",
      ]);
      const key = crypto.randomUUID();
      await saveViolationFile(db, actor, key, DAILY, NOW);
      const another = fileOf(
        "L-9,9982150002,r_apel,3171-10-12,3171-10-12 21:00,5,TKS",
      );

      expect(await saveViolationFile(db, actor, key, another, NOW)).toEqual(
        FILE_ALREADY_SENT,
      );
      expect(await saveViolationFile(db, other, key, DAILY, NOW)).toEqual(
        FILE_ALREADY_SENT,
      );
      expect(await uploaded(db, key)).toHaveLength(2);
    });
  });

  it("refuses a file with no row to save, and keeps no upload", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      const actor = await ki(db);
      const key = crypto.randomUUID();

      const saved = await saveViolationFile(
        db,
        actor,
        key,
        fileOf("L-1,9982150099,r_apel,3171-10-12,3171-10-12 21:00,5,TKS"),
        NOW,
      );

      expect(saved).toEqual(NOTHING_TO_SAVE);
      const uploads = await db
        .select()
        .from(dormViolationUploads)
        .where(eq(dormViolationUploads.id, key));
      expect(uploads).toHaveLength(0);
    });
  });

  it.each([
    "bam_bphk",
    "bam_spiritual",
    "dorm_manager",
    "head_of_unit",
    "student",
  ] as RoleId[])("refuses %s, and saves nothing", async (role) => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      const actor = await addViolationActor(db, "Bukan Pengunggah", [role]);
      const key = crypto.randomUUID();

      expect(await saveViolationFile(db, actor, key, DAILY, NOW)).toEqual(
        NOT_ALLOWED_TO_UPLOAD,
      );
      expect(await uploaded(db, key)).toHaveLength(0);
    });
  });
});
