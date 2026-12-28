// Sample Tahun akademik of this file: 3173 to 3173.
// Sample NIMs of this file: 9982170000 to 9982170099.
import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import { cancelViolationUpload } from "./cancel-violation-upload";
import { saveViolationFile } from "./save-violation-file";
import { addViolationActor, addViolationSetting } from "./test-violations";
import { readViolationUploads } from "./violation-uploads";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October 3173.
const SAVED_AT = new Date("3173-10-12T03:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;

function fileOf(name: string, ...lines: string[]) {
  return {
    name,
    bytes: new TextEncoder().encode(
      [
        "id_bam,nim,kode_jenis,tanggal,diumumkan,poin,tindak_lanjut",
        ...lines,
      ].join("\n"),
    ),
  };
}

describe("readViolationUploads", () => {
  it("lists the uploads, the latest first, with who, rows in force and whether Batalkan is offered", async () => {
    await inTestDatabase(async (db) => {
      await addViolationSetting(db, 3173, "Prodi Uji Riwayat Unggahan", [
        "9982170001",
        "9982170002",
        "9982170003",
        "9982170004",
        "9982170005",
      ]);
      const actor = await addViolationActor(db, "KI Uji Riwayat Unggahan", [
        "bam_compliance",
      ]);
      const first = crypto.randomUUID();
      const second = crypto.randomUUID();
      await saveViolationFile(
        db,
        actor,
        first,
        fileOf(
          "harian.csv",
          "R-1,9982170001,r_apel,3173-10-11,3173-10-11 21:00,5,TKS",
          "R-2,9982170002,r_apel,3173-10-11,3173-10-11 21:00,5,TKS",
        ),
        SAVED_AT,
      );
      const later = new Date(SAVED_AT.getTime() + 60_000);
      await saveViolationFile(
        db,
        actor,
        second,
        fileOf(
          "mingguan.csv",
          "R-3,9982170003,r_apel,3173-10-11,3173-10-11 21:00,5,TKS",
        ),
        later,
      );
      await cancelViolationUpload(
        db,
        actor,
        { uploadId: second, reason: "Berkas yang salah" },
        later,
      );

      const soon = await readViolationUploads(db, 1, later);
      const shown = soon.rows.filter((row) => [first, second].includes(row.id));

      expect(shown).toMatchObject([
        {
          id: second,
          fileName: "mingguan.csv",
          enteredBy: "KI Uji Riwayat Unggahan",
          rows: 1,
          inForce: 0,
          cancelledBy: "KI Uji Riwayat Unggahan",
          cancelReason: "Berkas yang salah",
          cancellable: false,
        },
        {
          id: first,
          fileName: "harian.csv",
          rows: 2,
          inForce: 2,
          cancelledAt: null,
          cancellable: true,
        },
      ]);
      const late = await readViolationUploads(
        db,
        1,
        new Date(SAVED_AT.getTime() + 8 * DAY_MS),
      );
      expect(late.rows.find((row) => row.id === first)?.cancellable).toBe(
        false,
      );
    });
  });
});
