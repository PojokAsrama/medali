// Sample Tahun akademik of this file: 3170 to 3170.
// Sample NIMs of this file: 9982140000 to 9982140099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormViolationTypes } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addViolationActor, addViolationSetting } from "./test-violations";
import { NOT_RESIDENT, UNKNOWN_CODE, UNKNOWN_NIM } from "./violation-file";
import {
  NOT_ALLOWED_TO_UPLOAD,
  previewViolationFile,
} from "./violation-file-check";
import { NOT_FOR_YOURSELF } from "./violation-input";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October 3170.
const NOW = new Date("3170-10-12T03:00:00Z");

const TITLES = "id_bam,nim,kode_jenis,tanggal,diumumkan,poin,tindak_lanjut";

function setUp(db: Database) {
  return addViolationSetting(db, 3170, "Prodi Uji Berkas Pelanggaran", [
    "9982140001",
    "9982140002",
    "9982140003",
    "9982140004",
    "9982140005",
  ]);
}

function fileOf(...lines: string[]) {
  return {
    name: "pelanggaran.csv",
    bytes: new TextEncoder().encode([TITLES, ...lines].join("\n")),
  };
}

describe("previewViolationFile", () => {
  it.each(["bam_compliance", "bam_kabid_sisfo"] as RoleId[])(
    "shows %s the ready rows of residents, in their dorm, with the points and the hukuman of the file, not of the type",
    async (role) => {
      await inTestDatabase(async (db) => {
        await setUp(db);
        const actor = await addViolationActor(db, "BAM Uji Berkas", [role]);

        const preview = await previewViolationFile(
          db,
          actor,
          fileOf(
            "L-1,9982140001,s_hewan,3170-10-12,3170-10-12 21:00,20,UPK",
            "L-2,9982140004,t_apel,3170-10-11,3170-10-11 21:00,1,Binsik",
          ),
          NOW,
        );

        if (!preview.ok) throw new Error(preview.error);
        expect(preview.value.ready).toBe(2);
        expect(preview.value.skipped).toBe(0);
        expect(preview.value.firstRows[0]).toMatchObject({
          idBam: "L-1",
          nim: "9982140001",
          name: "Ani Uji Pelanggaran",
          typeCode: "s_hewan",
          points: 20,
          punishment: "other",
          otherPunishment: "Ditindaklanjuti UPK",
        });
      });
    },
  );

  it("skips an unknown NIM, a student who lives in no dorm, the uploader's own student and a type switched off", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const own = setting.residents[1] ?? "";
      const actor = await addViolationActor(
        db,
        "KI Uji Berkas",
        ["bam_compliance"],
        own,
      );
      await db
        .update(dormViolationTypes)
        .set({ active: false })
        .where(eq(dormViolationTypes.code, "s_tamu"));

      const preview = await previewViolationFile(
        db,
        actor,
        fileOf(
          "L-1,9982140099,r_apel,3170-10-12,3170-10-12 21:00,5,TKS",
          "L-2,9982140005,r_apel,3170-10-12,3170-10-12 21:00,5,TKS",
          "L-3,9982140002,r_apel,3170-10-12,3170-10-12 21:00,5,TKS",
          "L-4,9982140001,s_tamu,3170-10-12,3170-10-12 21:00,15,UPK",
        ),
        NOW,
      );

      if (!preview.ok) throw new Error(preview.error);
      expect(preview.value.ready).toBe(0);
      expect(preview.value.firstSkipped.map((row) => row.reason)).toEqual([
        UNKNOWN_NIM,
        NOT_RESIDENT,
        NOT_FOR_YOURSELF,
        UNKNOWN_CODE,
      ]);
    });
  });

  it("refuses a file that is not CSV, saying what is wrong", async () => {
    await inTestDatabase(async (db) => {
      const actor = await addViolationActor(db, "KI Uji Berkas", [
        "bam_compliance",
      ]);

      const preview = await previewViolationFile(
        db,
        actor,
        { name: "pelanggaran.xlsx", bytes: new Uint8Array([1, 2, 3]) },
        NOW,
      );

      expect(preview.ok).toBe(false);
    });
  });

  it.each([
    "bam_bphk",
    "bam_spiritual",
    "dorm_manager",
    "head_of_unit",
    "student",
  ] as RoleId[])("refuses %s before reading the file", async (role) => {
    await inTestDatabase(async (db) => {
      const actor = await addViolationActor(db, "Bukan Pengunggah", [role]);

      expect(
        await previewViolationFile(
          db,
          actor,
          fileOf("L-1,9982140001,r_apel,3170-10-12,3170-10-12 21:00,5,TKS"),
          NOW,
        ),
      ).toEqual(NOT_ALLOWED_TO_UPLOAD);
    });
  });
});
