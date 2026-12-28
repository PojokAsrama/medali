// Sample Tahun akademik of this file: 3172 to 3172.
// Sample NIMs of this file: 9982160000 to 9982160099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormViolations, dormViolationUploads, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  cancelViolationUpload,
  UPLOAD_ALREADY_CANCELLED,
  UPLOAD_CANCEL_TOO_LATE,
  UPLOAD_HAS_CLEARED,
  UPLOAD_HAS_OWN_RECORD,
  UPLOAD_HAS_REDUCED,
  UPLOAD_NOT_FOUND,
} from "./cancel-violation-upload";
import { REMOVAL_REASON_TOO_SHORT } from "./removal-rules";
import { saveViolationFile } from "./save-violation-file";
import {
  addViolationActor,
  addViolationSetting,
  linesOf,
} from "./test-violations";
import { NOT_ALLOWED_TO_UPLOAD } from "./violation-file-check";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October 3172.
const SAVED_AT = new Date("3172-10-12T03:00:00Z");
// 22:00 on campus the same day: the row of 21:00 is announced, the one of the next day is not.
const NOW = new Date("3172-10-12T15:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;

const REASON = "Berkas minggu yang salah";

function fileOf(...lines: string[]) {
  return {
    name: "pelanggaran.csv",
    bytes: new TextEncoder().encode(
      [
        "id_bam,nim,kode_jenis,tanggal,diumumkan,poin,tindak_lanjut",
        ...lines,
      ].join("\n"),
    ),
  };
}

const FILE = fileOf(
  "L-1,9982160001,r_apel,3172-10-12,3172-10-12 21:00,5,TKS",
  "L-2,9982160002,r_apel,3172-10-12,3172-10-13 21:00,5,TKS",
);

async function uploadOf(
  db: Database,
): Promise<{ actor: AccountForAccess; uploadId: string }> {
  await addViolationSetting(db, 3172, "Prodi Uji Batal Unggahan", [
    "9982160001",
    "9982160002",
    "9982160003",
    "9982160004",
    "9982160005",
  ]);
  const actor = await addViolationActor(db, "KI Uji Batal Unggahan", [
    "bam_compliance",
  ]);
  const uploadId = crypto.randomUUID();
  const saved = await saveViolationFile(db, actor, uploadId, FILE, SAVED_AT);
  if (!saved.ok) throw new Error(saved.error);
  return { actor, uploadId };
}

function rowsOf(db: Database, uploadId: string) {
  return db
    .select()
    .from(dormViolations)
    .where(eq(dormViolations.uploadId, uploadId))
    .orderBy(dormViolations.bamId);
}

describe("cancelViolationUpload", () => {
  it.each(["bam_compliance", "bam_kabid_sisfo"] as RoleId[])(
    "lets %s take every row out: an announced one removed, one not announced cancelled, each with a line in the log",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { uploadId } = await uploadOf(db);
        const actor = await addViolationActor(db, "Pembatal Uji", [role]);

        const cancelled = await cancelViolationUpload(
          db,
          actor,
          { uploadId, reason: `  ${REASON}  ` },
          NOW,
        );

        expect(cancelled).toEqual({
          ok: true,
          value: { fileName: "pelanggaran.csv", rows: 2 },
        });
        const [announced, waiting] = await rowsOf(db, uploadId);
        expect(announced).toMatchObject({
          bamId: "L-1",
          removedBy: actor.id,
          removedAt: NOW,
          removalReason: REASON,
          cancelledAt: null,
        });
        expect(waiting).toMatchObject({
          bamId: "L-2",
          cancelledBy: actor.id,
          cancelledAt: NOW,
          removedAt: null,
        });
        expect(await linesOf(db, announced?.id ?? "")).toMatchObject([
          { action: "entered" },
          { action: "removed", changedBy: actor.id },
        ]);
        expect(await linesOf(db, waiting?.id ?? "")).toMatchObject([
          { action: "entered" },
          { action: "cancelled", changedBy: actor.id },
        ]);
        const [upload] = await db
          .select()
          .from(dormViolationUploads)
          .where(eq(dormViolationUploads.id, uploadId));
        expect(upload).toMatchObject({
          cancelledBy: actor.id,
          cancelledAt: NOW,
          cancelReason: REASON,
        });
      });
    },
  );

  it("lets the id_bam of a cancelled upload be uploaded again", async () => {
    await inTestDatabase(async (db) => {
      const { actor, uploadId } = await uploadOf(db);
      await cancelViolationUpload(db, actor, { uploadId, reason: REASON }, NOW);

      const again = await saveViolationFile(
        db,
        actor,
        crypto.randomUUID(),
        fileOf("L-1,9982160001,r_apel,3172-10-12,3172-10-12 21:00,5,TKS"),
        NOW,
      );

      expect(again).toEqual({ ok: true, value: { saved: 1 } });
    });
  });

  it("refuses after 7 days, a second cancel, an Alasan under 5 letters and an unknown upload, and changes nothing", async () => {
    await inTestDatabase(async (db) => {
      const { actor, uploadId } = await uploadOf(db);
      const late = new Date(SAVED_AT.getTime() + 7 * DAY_MS + 1);

      expect(
        await cancelViolationUpload(
          db,
          actor,
          { uploadId, reason: REASON },
          late,
        ),
      ).toEqual(UPLOAD_CANCEL_TOO_LATE);
      expect(
        await cancelViolationUpload(
          db,
          actor,
          { uploadId, reason: "abc" },
          NOW,
        ),
      ).toEqual({ ok: false, error: REMOVAL_REASON_TOO_SHORT });
      expect(
        await cancelViolationUpload(
          db,
          actor,
          { uploadId: crypto.randomUUID(), reason: REASON },
          NOW,
        ),
      ).toEqual(UPLOAD_NOT_FOUND);
      expect(
        await cancelViolationUpload(
          db,
          actor,
          { uploadId: 42, reason: REASON },
          NOW,
        ),
      ).toEqual(UPLOAD_NOT_FOUND);
      const rows = await rowsOf(db, uploadId);
      expect(rows.every((row) => row.removedAt === null)).toBe(true);
      expect(rows.every((row) => row.cancelledAt === null)).toBe(true);

      await cancelViolationUpload(db, actor, { uploadId, reason: REASON }, NOW);
      expect(
        await cancelViolationUpload(
          db,
          actor,
          { uploadId, reason: REASON },
          NOW,
        ),
      ).toEqual(UPLOAD_ALREADY_CANCELLED);
    });
  });

  it("refuses an upload with a row about the one cancelling, and changes nothing", async () => {
    await inTestDatabase(async (db) => {
      const { uploadId } = await uploadOf(db);
      const [own] = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.nim, "9982160002"));
      const actor = await addViolationActor(
        db,
        "Sisfo Uji Milik Sendiri",
        ["bam_kabid_sisfo"],
        own?.id ?? null,
      );

      expect(
        await cancelViolationUpload(
          db,
          actor,
          { uploadId, reason: REASON },
          NOW,
        ),
      ).toEqual(UPLOAD_HAS_OWN_RECORD);
      const rows = await rowsOf(db, uploadId);
      expect(rows.every((row) => row.cancelledAt === null)).toBe(true);
      expect(rows.every((row) => row.removedAt === null)).toBe(true);
    });
  });

  it("refuses an upload with a cleared row, and changes nothing", async () => {
    await inTestDatabase(async (db) => {
      const { actor, uploadId } = await uploadOf(db);
      await db
        .update(dormViolations)
        .set({
          clearedBy: actor.id,
          clearedAt: NOW,
          clearingReason: "Advokasi diterima BAM",
        })
        .where(eq(dormViolations.bamId, "L-1"));

      expect(
        await cancelViolationUpload(
          db,
          actor,
          { uploadId, reason: REASON },
          NOW,
        ),
      ).toEqual(UPLOAD_HAS_CLEARED);
      const rows = await rowsOf(db, uploadId);
      expect(rows.every((row) => row.removedAt === null)).toBe(true);
    });
  });

  it("refuses an upload with a row Pengelola Asrama reduced, and changes nothing", async () => {
    await inTestDatabase(async (db) => {
      const { actor, uploadId } = await uploadOf(db);
      await db
        .update(dormViolations)
        .set({
          reducedBy: actor.id,
          reducedAt: NOW,
          reductionReason: "Hasil klarifikasi diterima",
        })
        .where(eq(dormViolations.bamId, "L-1"));

      expect(
        await cancelViolationUpload(
          db,
          actor,
          { uploadId, reason: REASON },
          NOW,
        ),
      ).toEqual(UPLOAD_HAS_REDUCED);
      const rows = await rowsOf(db, uploadId);
      expect(rows.every((row) => row.cancelledAt === null)).toBe(true);
    });
  });

  it.each([
    "bam_bphk",
    "bam_spiritual",
    "dorm_manager",
    "head_of_unit",
    "student",
  ] as RoleId[])("refuses %s, and changes nothing", async (role) => {
    await inTestDatabase(async (db) => {
      const { uploadId } = await uploadOf(db);
      const other = await addViolationActor(db, "Bukan Pembatal", [role]);

      expect(
        await cancelViolationUpload(
          db,
          other,
          { uploadId, reason: REASON },
          NOW,
        ),
      ).toEqual(NOT_ALLOWED_TO_UPLOAD);
      const rows = await rowsOf(db, uploadId);
      expect(rows.every((row) => row.removedAt === null)).toBe(true);
    });
  });
});
