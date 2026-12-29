// Sample Tahun akademik of this file: 2941 to 2941.
// Sample NIMs of this file: 9937981500 to 9937981599.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { dormViolations } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { checkReturn } from "./check-return";
import { NOTE_TOO_LONG } from "./decide-leave";
import { verifyReturn } from "./decide-return";
import { REJECTION_NEEDS_NOTE } from "./leave-messages";
import { OWN_RECORD } from "./own-record";
import {
  CHECK_NOT_ALLOWED,
  NO_CHECK_DECISION,
  REPORT_NOT_FOUND,
  reportDecidedFirst,
  VERIFY_NOT_ALLOWED,
} from "./return-messages";
import { addTestResidents } from "./test-leave";
import { addTestActor } from "./test-records";
import {
  addApprovedLeave,
  addTestReport,
  campusAt,
  reportById,
} from "./test-returns";
import { linesOf } from "./test-violations";
import { readAnnouncement } from "./violation-announcement";
import { recordStatus } from "./violation-status";

const inTestDatabase = withTestDatabase();

// 17:00 on campus on 13 October 2941, after the report.
const NOW = campusAt("2941-10-13T17:00");

/** The violations of a student, as they are kept. */
function violationsOf(db: Database, studentId: string) {
  return db
    .select()
    .from(dormViolations)
    .where(eq(dormViolations.studentId, studentId));
}

/** Izin pesiar out until 16:00 on 13 October 2941, its report sent at 16:12. */
async function addRecords(db: Database) {
  const [ani, bea] = await addTestResidents(db, 2941, "Prodi Uji Periksa KI", [
    "9937981501",
    "9937981502",
  ]);
  if (!ani || !bea) throw new Error("The residents were not added.");
  const manager = await addTestActor(db, "Pengelola Uji Periksa KI", [
    "dorm_manager",
  ]);
  const ki = await addTestActor(db, "BAM KI Uji Periksa", ["bam_compliance"]);
  const bphk = await addTestActor(db, "BAM BPHK Uji Periksa KI", ["bam_bphk"]);
  const aniKi = await addTestActor(
    db,
    "Ani KI Uji Periksa",
    ["student", "bam_compliance"],
    ani.studentId,
  );
  const leaveId = await addApprovedLeave(db, ani.studentId, manager.id, {
    kind: "outing",
    startsAt: "2941-10-13T09:00",
    endsAt: "2941-10-13T16:00",
  });
  const reportId = await addTestReport(db, leaveId, "2941-10-13T16:12");
  return { ani, bea, manager, ki, bphk, aniKi, leaveId, reportId };
}

describe("checkReturn", () => {
  it("moves a report that waits on to Pengelola Asrama with Setujui, as a verification of BAM - BPHK does", async () => {
    await inTestDatabase(async (db) => {
      const { ki, reportId } = await addRecords(db);

      const approved = await checkReturn(
        db,
        ki,
        reportId,
        "approve",
        "  Foto jelas.  ",
        NOW,
      );

      expect(approved).toEqual({ ok: true, value: "verified" });
      const kept = await reportById(db, reportId);
      expect(kept).toMatchObject({
        status: "verified",
        verifiedBy: ki.id,
        verifyNote: "Foto jelas.",
      });
      expect(kept?.verifiedAt).toBeInstanceOf(Date);
    });
  });

  it("rejects only with a note of at most 500 letters", async () => {
    await inTestDatabase(async (db) => {
      const { ki, reportId } = await addRecords(db);

      expect(await checkReturn(db, ki, reportId, "reject", "  ", NOW)).toEqual(
        REJECTION_NEEDS_NOTE,
      );
      expect(
        await checkReturn(db, ki, reportId, "reject", "a".repeat(501), NOW),
      ).toEqual(NOTE_TOO_LONG);
      expect((await reportById(db, reportId))?.status).toBe("waiting");
      expect(
        await checkReturn(db, ki, reportId, "reject", "a".repeat(500), NOW),
      ).toEqual({ ok: true, value: "rejected" });
      expect(await reportById(db, reportId)).toMatchObject({
        status: "rejected",
        verifiedBy: ki.id,
        verifyNote: "a".repeat(500),
      });
    });
  });

  it("puts the resident of a rejected report on Pengumuman pelanggaran at once, with Klarifikasi ke BAM", async () => {
    await inTestDatabase(async (db) => {
      const { ani, ki, reportId } = await addRecords(db);

      await checkReturn(db, ki, reportId, "reject", " Foto buram. ", NOW);

      const [violation, more] = await violationsOf(db, ani.studentId);
      expect(more).toBeUndefined();
      expect(violation).toMatchObject({
        dorm: "cipta_bakti",
        day: "2941-10-13",
        reason: "Laporan kembali ditolak: Foto buram.",
        punishment: "bam_clarification",
        otherPunishment: "",
        announcedAt: NOW,
        enteredBy: ki.id,
        enteredAt: NOW,
        cancelledAt: null,
      });
      const lines = await linesOf(db, violation?.id ?? "");
      expect(lines.map((line) => [line.action, line.changedBy])).toEqual([
        ["entered", ki.id],
      ]);
      const shown = await readAnnouncement(db, undefined, NOW, null, 1);
      const row = shown.rows.find((each) => each.id === violation?.id);
      expect(row).toMatchObject({ punishment: "bam_clarification" });
      const later = campusAt("2941-12-13T17:00");
      expect(
        recordStatus(
          NOW,
          row?.appeal ?? null,
          false,
          later,
          "bam_clarification",
          false,
        ),
      ).toBe("bam_clarification");
    });
  });

  it("keeps the whole of a 500-letter note in the reason", async () => {
    await inTestDatabase(async (db) => {
      const { ani, ki, reportId } = await addRecords(db);

      const note = "a".repeat(500);
      await checkReturn(db, ki, reportId, "reject", note, NOW);

      const [violation] = await violationsOf(db, ani.studentId);
      expect(violation?.reason).toBe(`Laporan kembali ditolak: ${note}`);
    });
  });

  it("adds no violation on a refused Tolak, nor on Tolak of BAM - BPHK", async () => {
    await inTestDatabase(async (db) => {
      const { ani, ki, aniKi, bphk, reportId } = await addRecords(db);

      await checkReturn(db, aniKi, reportId, "reject", "Foto buram.", NOW);
      await verifyReturn(db, bphk, reportId, "reject", "Foto buram.");
      await checkReturn(db, ki, reportId, "reject", "Foto buram.", NOW);

      expect(await violationsOf(db, ani.studentId)).toEqual([]);
    });
  });

  it("adds no violation on Setujui", async () => {
    await inTestDatabase(async (db) => {
      const { ani, ki, reportId } = await addRecords(db);

      await checkReturn(db, ki, reportId, "approve", "", NOW);

      expect(await violationsOf(db, ani.studentId)).toEqual([]);
    });
  });

  it("refuses every role but BAM - KI, and BAM - KI the check of BAM - BPHK", async () => {
    await inTestDatabase(async (db) => {
      const { ki, bphk, manager, reportId } = await addRecords(db);

      for (const actor of [bphk, manager]) {
        expect(
          await checkReturn(db, actor, reportId, "approve", "", NOW),
        ).toEqual(CHECK_NOT_ALLOWED);
      }
      expect(await verifyReturn(db, ki, reportId, "verify", "")).toEqual(
        VERIFY_NOT_ALLOWED,
      );
      expect((await reportById(db, reportId))?.status).toBe("waiting");
    });
  });

  it("refuses a resident who is also BAM - KI their own report, and keeps it waiting", async () => {
    await inTestDatabase(async (db) => {
      const { aniKi, reportId } = await addRecords(db);

      for (const key of [reportId, reportId.toUpperCase()]) {
        expect(await checkReturn(db, aniKi, key, "approve", "", NOW)).toEqual(
          OWN_RECORD,
        );
        expect(
          await checkReturn(db, aniKi, key, "reject", "Foto buram.", NOW),
        ).toEqual(OWN_RECORD);
      }
      expect(await reportById(db, reportId)).toMatchObject({
        status: "waiting",
        verifiedBy: null,
      });
    });
  });

  it("refuses a report that no longer waits, saying how it was decided, and what is not a decision", async () => {
    await inTestDatabase(async (db) => {
      const { ki, bphk, reportId } = await addRecords(db);
      await verifyReturn(db, bphk, reportId, "verify", "");

      expect(
        await checkReturn(db, ki, reportId, "reject", "Buram.", NOW),
      ).toEqual(reportDecidedFirst("verified"));
      expect(await checkReturn(db, ki, reportId, "verify", "", NOW)).toEqual(
        NO_CHECK_DECISION,
      );
      expect(
        await checkReturn(db, ki, crypto.randomUUID(), "approve", "", NOW),
      ).toEqual(REPORT_NOT_FOUND);
      expect(
        await checkReturn(db, ki, "bukan-kunci", "approve", "", NOW),
      ).toEqual(REPORT_NOT_FOUND);
    });
  });
});
