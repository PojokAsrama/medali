// Sample Tahun akademik of this file: 2941 to 2941.
// Sample NIMs of this file: 9937981500 to 9937981599.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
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
import { addApprovedLeave, addTestReport, reportById } from "./test-returns";

const inTestDatabase = withTestDatabase();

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

      expect(await checkReturn(db, ki, reportId, "reject", "  ")).toEqual(
        REJECTION_NEEDS_NOTE,
      );
      expect(
        await checkReturn(db, ki, reportId, "reject", "a".repeat(501)),
      ).toEqual(NOTE_TOO_LONG);
      expect((await reportById(db, reportId))?.status).toBe("waiting");
      expect(
        await checkReturn(db, ki, reportId, "reject", "a".repeat(500)),
      ).toEqual({ ok: true, value: "rejected" });
      expect(await reportById(db, reportId)).toMatchObject({
        status: "rejected",
        verifiedBy: ki.id,
        verifyNote: "a".repeat(500),
      });
    });
  });

  it("refuses every role but BAM - KI, and BAM - KI the check of BAM - BPHK", async () => {
    await inTestDatabase(async (db) => {
      const { ki, bphk, manager, reportId } = await addRecords(db);

      for (const actor of [bphk, manager]) {
        expect(await checkReturn(db, actor, reportId, "approve", "")).toEqual(
          CHECK_NOT_ALLOWED,
        );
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
        expect(await checkReturn(db, aniKi, key, "approve", "")).toEqual(
          OWN_RECORD,
        );
        expect(
          await checkReturn(db, aniKi, key, "reject", "Foto buram."),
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

      expect(await checkReturn(db, ki, reportId, "reject", "Buram.")).toEqual(
        reportDecidedFirst("verified"),
      );
      expect(await checkReturn(db, ki, reportId, "verify", "")).toEqual(
        NO_CHECK_DECISION,
      );
      expect(
        await checkReturn(db, ki, crypto.randomUUID(), "approve", ""),
      ).toEqual(REPORT_NOT_FOUND);
      expect(await checkReturn(db, ki, "bukan-kunci", "approve", "")).toEqual(
        REPORT_NOT_FOUND,
      );
    });
  });
});
