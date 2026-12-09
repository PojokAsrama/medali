// Sample NIMs of this file: 9937920000 to 9937920099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { dormViolations } from "@/db/schema";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { memoryStore } from "@/files/memory-store";
import type { Parsed } from "@/parsed";
import { checkReturn } from "./check-return";
import { validateReturn, verifyReturn } from "./decide-return";
import { DEPARTURE_ALREADY_SENT } from "./departure-messages";
import { recordReturn } from "./record-return";
import {
  ALREADY_BACK,
  RETURN_RECORDED_FIRST,
  reportDecidedFirst,
} from "./return-messages";
import {
  DEPARTURE_PHOTO_FILE_NAME,
  RETURN_PHOTO_FILE_NAME,
} from "./return-photo";
import { sendDepartureReport } from "./send-departure-report";
import { sendReturnReport } from "./send-return-report";
import { addTestResidents, leaveById, type TestResident } from "./test-leave";
import { addTestActor } from "./test-records";
import {
  addApprovedLeave,
  addTestDeparture,
  addTestReport,
  campusAt,
  departuresOf,
  NO_NOTE,
  ON_TIME_NOTE,
  reportById,
  reportsOf,
} from "./test-returns";

/*
 * Two saves at the same moment need two connections that both see the
 * saved rows. So these checks have a database of their own, dropped at
 * the end, and each uses a resident of its own.
 */
const own = withOwnTestDatabase("lapor");

const PHOTO = {
  name: RETURN_PHOTO_FILE_NAME,
  bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]),
};

let residents: TestResident[] | undefined;

/** The residents, once for the file: angkatan 2930 lives in the dorm then. */
async function resident(place: number): Promise<TestResident> {
  residents ??= await addTestResidents(
    own.db,
    2930,
    "Prodi Uji Lapor Sekaligus",
    [
      "9937920001",
      "9937920002",
      "9937920003",
      "9937920004",
      "9937920005",
      "9937920006",
      "9937920007",
      "9937920008",
    ],
  );
  const found = residents[place];
  if (!found) throw new Error("There is no such resident.");
  return found;
}

/** Approved Izin pesiar of a resident, out from 09:00 to 16:00 on 13 October 2930, reported out at 09:05. */
async function outingOf(place: number) {
  const out = await resident(place);
  const manager = await addTestActor(own.db, `Pengelola Uji ${place}`, [
    "dorm_manager",
  ]);
  const leaveId = await addApprovedLeave(own.db, out.studentId, manager.id, {
    kind: "outing",
    startsAt: "2930-10-13T09:00",
    endsAt: "2930-10-13T16:00",
  });
  await addTestDeparture(own.db, leaveId, "2930-10-13T09:05");
  return { out, manager, leaveId };
}

const ON_TIME = campusAt("2930-10-13T15:50");

describe("a report of a return sent twice at the same moment", () => {
  it("is kept once: the second waits, then answers the same, and its photo is removed", async () => {
    const { out, leaveId } = await outingOf(0);
    const store = memoryStore();
    const reportId = crypto.randomUUID();
    const send = (db: Parameters<typeof sendReturnReport>[0]) =>
      sendReturnReport(db, store, out, leaveId, reportId, PHOTO, ON_TIME);

    const both = await own.atOnce(send, send);

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(both.sooner);
    expect(await reportsOf(own.db, leaveId)).toHaveLength(1);
    expect(store.files.size).toBe(1);
  });
});

/** Approved Izin pesiar of resident 0 on a day of October 2930, not reported out. */
async function notOutOn(day: string) {
  const out = await resident(0);
  const manager = await addTestActor(own.db, `Pengelola Uji Keluar ${day}`, [
    "dorm_manager",
  ]);
  const leaveId = await addApprovedLeave(own.db, out.studentId, manager.id, {
    kind: "outing",
    startsAt: `2930-10-${day}T09:00`,
    endsAt: `2930-10-${day}T16:00`,
  });
  const store = memoryStore();
  const photo = { ...PHOTO, name: DEPARTURE_PHOTO_FILE_NAME };
  const leaving = campusAt(`2930-10-${day}T09:05`);
  const send =
    (key: string) => (db: Parameters<typeof sendDepartureReport>[0]) =>
      sendDepartureReport(db, store, out, leaveId, key, photo, leaving);
  return { leaveId, store, send };
}

describe("a report of leaving sent twice at the same moment", () => {
  it("is kept once by its key: the second waits, then answers the same, and its photo is removed", async () => {
    const { leaveId, store, send } = await notOutOn("14");
    const reportId = crypto.randomUUID();

    const both = await own.atOnce(send(reportId), send(reportId));

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(both.sooner);
    expect(await departuresOf(own.db, leaveId)).toHaveLength(1);
    expect(store.files.size).toBe(1);
  });

  it("keeps one of two with other keys: the second waits, then is refused, and its photo is removed", async () => {
    const { leaveId, store, send } = await notOutOn("15");

    const both = await own.atOnce(
      send(crypto.randomUUID()),
      send(crypto.randomUUID()),
    );

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(DEPARTURE_ALREADY_SENT);
    expect(await departuresOf(own.db, leaveId)).toHaveLength(1);
    expect(store.files.size).toBe(1);
  });
});

const AFTER = campusAt("2930-10-13T17:00");

describe("two returns of one leave at the same moment", () => {
  it("lets the return recorded first win: a second record waits, then is refused", async () => {
    const { manager, leaveId } = await outingOf(3);
    const bam = await addTestActor(own.db, "BAM Uji Catat 3", ["bam_bphk"]);

    const both = await own.atOnce<Parsed<unknown>>(
      (db) =>
        recordReturn(
          db,
          null,
          bam,
          leaveId,
          "2930-10-13T16:10",
          ON_TIME_NOTE,
          AFTER,
        ),
      (db) =>
        recordReturn(
          db,
          null,
          manager,
          leaveId,
          "2930-10-13T16:15",
          ON_TIME_NOTE,
          AFTER,
        ),
    );

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(RETURN_RECORDED_FIRST);
    expect(await leaveById(own.db, leaveId)).toMatchObject({
      returnedAt: campusAt("2930-10-13T16:10"),
      returnRecordedBy: bam.id,
    });
  });

  it("keeps no report sent while the return is recorded: it waits, then is refused", async () => {
    const { out, manager, leaveId } = await outingOf(4);
    const store = memoryStore();

    const both = await own.atOnce<Parsed<unknown>>(
      (db) =>
        recordReturn(
          db,
          null,
          manager,
          leaveId,
          "2930-10-13T16:10",
          ON_TIME_NOTE,
          AFTER,
        ),
      (db) =>
        sendReturnReport(
          db,
          store,
          out,
          leaveId,
          crypto.randomUUID(),
          PHOTO,
          AFTER,
        ),
    );

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(ALREADY_BACK);
    expect(await reportsOf(own.db, leaveId)).toEqual([]);
    expect(store.files.size).toBe(0);
  });
});

/** A report of a resident's leave, sent on time, as BAM - BPHK left it. */
async function reportOf(place: number, status: "waiting" | "verified") {
  const { manager, leaveId } = await outingOf(place);
  const bam = await addTestActor(own.db, `BAM Uji ${place}`, ["bam_bphk"]);
  const otherBam = await addTestActor(own.db, `BAM Lain Uji ${place}`, [
    "bam_bphk",
  ]);
  const verified =
    status === "verified"
      ? { status, verifiedBy: bam.id, verifiedAt: new Date() }
      : {};
  const reportId = await addTestReport(
    own.db,
    leaveId,
    "2930-10-13T15:50",
    verified,
  );
  return { manager, bam, otherBam, leaveId, reportId };
}

describe("two decisions on one report at the same moment", () => {
  it("lets the rejection of one BAM - BPHK that comes first win: the verification of another waits, then is refused", async () => {
    const { bam, otherBam, reportId } = await reportOf(1, "waiting");

    const both = await own.atOnce<Parsed<unknown>>(
      (db) => verifyReturn(db, bam, reportId, "reject", "Foto buram."),
      (db) => verifyReturn(db, otherBam, reportId, "verify", ""),
    );

    expect(both.sooner).toEqual({ ok: true, value: "rejected" });
    expect(both.later).toEqual(reportDecidedFirst("rejected"));
    expect((await reportById(own.db, reportId))?.verifiedBy).toBe(bam.id);
  });

  it("lets the Setujui of BAM - KI that comes first win: a rejection of BAM - BPHK at once waits, then is refused", async () => {
    const { bam, reportId } = await reportOf(6, "waiting");
    const ki = await addTestActor(own.db, "BAM KI Uji 6", ["bam_compliance"]);

    const both = await own.atOnce<Parsed<unknown>>(
      (db) =>
        checkReturn(
          db,
          ki,
          reportId,
          "approve",
          "",
          campusAt("2930-10-13T17:00"),
        ),
      (db) => verifyReturn(db, bam, reportId, "reject", "Foto buram."),
    );

    expect(both.sooner).toEqual({ ok: true, value: "verified" });
    expect(both.later).toEqual(reportDecidedFirst("verified"));
    expect((await reportById(own.db, reportId))?.verifiedBy).toBe(ki.id);
  });

  it("adds no violation when the Tolak of BAM - KI comes second: it waits, then is refused", async () => {
    const { bam, reportId } = await reportOf(7, "waiting");
    const ki = await addTestActor(own.db, "BAM KI Uji 7", ["bam_compliance"]);

    const both = await own.atOnce<Parsed<unknown>>(
      (db) => verifyReturn(db, bam, reportId, "verify", ""),
      (db) =>
        checkReturn(
          db,
          ki,
          reportId,
          "reject",
          "Foto buram.",
          campusAt("2930-10-13T17:00"),
        ),
    );

    expect(both.sooner).toEqual({ ok: true, value: "verified" });
    expect(both.later).toEqual(reportDecidedFirst("verified"));
    const out = await resident(7);
    expect(
      await own.db
        .select()
        .from(dormViolations)
        .where(eq(dormViolations.studentId, out.studentId)),
    ).toEqual([]);
  });

  it("lets the validation that comes first win: a rejection of Pengelola Asrama at once waits, then is refused, and the leave stays Selesai", async () => {
    const { manager, leaveId, reportId } = await reportOf(2, "verified");

    const both = await own.atOnce<Parsed<unknown>>(
      (db) =>
        validateReturn(
          db,
          null,
          manager,
          reportId,
          "validate",
          "",
          ON_TIME_NOTE,
        ),
      (db) =>
        validateReturn(
          db,
          null,
          manager,
          reportId,
          "reject",
          "Bukan asrama.",
          NO_NOTE,
        ),
    );

    expect(both.sooner).toEqual({ ok: true, value: "validated" });
    expect(both.later).toEqual(reportDecidedFirst("validated"));
    expect((await leaveById(own.db, leaveId))?.status).toBe("completed");
  });

  it("keeps one validation pressed twice: the second waits, then is refused as decided first", async () => {
    const { manager, leaveId, reportId } = await reportOf(5, "verified");
    const press = (db: Parameters<typeof validateReturn>[0]) =>
      validateReturn(db, null, manager, reportId, "validate", "", ON_TIME_NOTE);

    const both = await own.atOnce<Parsed<unknown>>(press, press);

    expect(both.sooner).toEqual({ ok: true, value: "validated" });
    expect(both.later).toEqual(reportDecidedFirst("validated"));
    expect(both.later).toMatchObject({ stale: true });
    expect(await leaveById(own.db, leaveId)).toMatchObject({
      status: "completed",
      returnedAt: campusAt("2930-10-13T15:50"),
    });
  });
});
