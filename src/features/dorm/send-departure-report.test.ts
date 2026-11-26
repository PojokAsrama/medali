// Sample Tahun akademik of this file: 7610 to 7610.
// Sample NIMs of this file: 9976100000 to 9976100099.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import {
  DEPARTURE_ALREADY_SENT,
  DEPARTURE_CLOSED,
  DEPARTURE_KEY_USED,
  DEPARTURE_NOT_ALLOWED,
  DEPARTURE_NOT_APPROVED,
  departureNotOpen,
  departureSentWords,
  NEEDS_NO_DEPARTURE,
} from "./departure-messages";
import { LEAVE_NOT_FOUND } from "./leave-messages";
import { NO_RETURN_PHOTO_STORAGE } from "./return-messages";
import { DEPARTURE_PHOTO_FILE_NAME, RETURN_PHOTO_FAULTS } from "./return-photo";
import { sendDepartureReport } from "./send-departure-report";
import { addTestResidents } from "./test-leave";
import { addTestActor } from "./test-records";
import { addApprovedLeave, campusAt, departuresOf } from "./test-returns";

const inTestDatabase = withTestDatabase();

/** A made-up photo: bytes that start as a JPEG does. It is a picture of nobody. */
function photo(bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])) {
  return { name: DEPARTURE_PHOTO_FILE_NAME, bytes };
}

async function addRecords(db: Database) {
  const [ani, bea] = await addTestResidents(db, 7610, "Prodi Uji Keluar", [
    "9976100001",
    "9976100002",
  ]);
  if (!ani || !bea) throw new Error("The residents were not added.");
  const manager = await addTestActor(db, "Pengelola Uji Keluar", [
    "dorm_manager",
  ]);
  const leaveId = await addApprovedLeave(db, ani.studentId, manager.id, {
    kind: "outing",
    startsAt: "7610-10-13T09:00",
    endsAt: "7610-10-13T16:00",
  });
  return { ani, bea, manager, leaveId };
}

const LEAVING = campusAt("7610-10-13T09:05");

describe("sendDepartureReport", () => {
  it("keeps the report at the server's time, with its photo, needing no check", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId } = await addRecords(db);
      const store = memoryStore();
      const reportId = crypto.randomUUID();

      const sent = await sendDepartureReport(
        db,
        store,
        ani,
        leaveId,
        reportId,
        photo(),
        LEAVING,
      );

      expect(sent).toEqual({
        ok: true,
        value: departureSentWords("13 Okt 7610, 09.05"),
      });
      const [kept] = await departuresOf(db, leaveId);
      expect(kept).toMatchObject({ id: reportId, sentAt: LEAVING });
      expect(kept?.photoKey).toMatch(/^departure-photos\//);
      expect(store.files.size).toBe(1);
    });
  });

  it("opens 30 minutes before Berangkat and closes after Kembali", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId } = await addRecords(db);
      const store = memoryStore();
      const send = (at: string) =>
        sendDepartureReport(
          db,
          store,
          ani,
          leaveId,
          crypto.randomUUID(),
          photo(),
          campusAt(at),
        );

      expect(await send("7610-10-13T08:29")).toEqual(
        departureNotOpen("13 Okt 7610, 08.30"),
      );
      expect(await send("7610-10-13T16:01")).toEqual(DEPARTURE_CLOSED);
      expect(await departuresOf(db, leaveId)).toEqual([]);
      expect(store.files.size).toBe(0);

      expect((await send("7610-10-13T08:30")).ok).toBe(true);
    });
  });

  it("refuses a second report of the same leave, and keeps its photo once", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId } = await addRecords(db);
      const store = memoryStore();
      const send = () =>
        sendDepartureReport(
          db,
          store,
          ani,
          leaveId,
          crypto.randomUUID(),
          photo(),
          LEAVING,
        );

      await send();

      expect(await send()).toEqual(DEPARTURE_ALREADY_SENT);
      expect(await departuresOf(db, leaveId)).toHaveLength(1);
      expect(store.files.size).toBe(1);
    });
  });

  it("keeps a report sent twice once, with the same answer, and refuses its key for another leave", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager, leaveId } = await addRecords(db);
      const store = memoryStore();
      const reportId = crypto.randomUUID();
      const send = () =>
        sendDepartureReport(
          db,
          store,
          ani,
          leaveId,
          reportId,
          photo(),
          LEAVING,
        );

      const first = await send();
      const second = await send();

      expect(second).toEqual(first);
      expect(await departuresOf(db, leaveId)).toHaveLength(1);
      expect(store.files.size).toBe(1);

      const other = await addApprovedLeave(db, ani.studentId, manager.id, {
        startsAt: "7610-10-15T09:00",
        endsAt: "7610-10-15T16:00",
      });
      expect(
        await sendDepartureReport(
          db,
          store,
          ani,
          other,
          reportId,
          photo(),
          campusAt("7610-10-15T09:05"),
        ),
      ).toEqual(DEPARTURE_KEY_USED);
    });
  });

  it("answers a report for another resident's leave as one that does not exist", async () => {
    await inTestDatabase(async (db) => {
      const { bea, leaveId } = await addRecords(db);

      const sent = await sendDepartureReport(
        db,
        memoryStore(),
        bea,
        leaveId,
        crypto.randomUUID(),
        photo(),
        LEAVING,
      );

      expect(sent).toEqual(LEAVE_NOT_FOUND);
      expect(await departuresOf(db, leaveId)).toEqual([]);
    });
  });

  it("refuses a role without the right, even with a student of its own", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId } = await addRecords(db);

      const sent = await sendDepartureReport(
        db,
        memoryStore(),
        { roles: ["head_of_unit"], studentId: ani.studentId },
        leaveId,
        crypto.randomUUID(),
        photo(),
        LEAVING,
      );

      expect(sent).toEqual(DEPARTURE_NOT_ALLOWED);
    });
  });

  it("asks no report for ITMK, and none for leave that waits for a decision", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager } = await addRecords(db);
      const itmkId = await addApprovedLeave(db, ani.studentId, manager.id, {
        kind: "skip_activities",
        startsAt: "7610-10-14T19:00",
        endsAt: "7610-10-14T21:00",
      });
      const waitingId = await addApprovedLeave(
        db,
        ani.studentId,
        manager.id,
        { startsAt: "7610-10-16T09:00", endsAt: "7610-10-16T16:00" },
        { status: "submitted", decidedBy: null, decidedAt: null },
      );
      const send = (leaveId: string, at: string) =>
        sendDepartureReport(
          db,
          memoryStore(),
          ani,
          leaveId,
          crypto.randomUUID(),
          photo(),
          campusAt(at),
        );

      expect(await send(itmkId, "7610-10-14T19:05")).toEqual(
        NEEDS_NO_DEPARTURE,
      );
      expect(await send(waitingId, "7610-10-16T09:05")).toEqual(
        DEPARTURE_NOT_APPROVED,
      );
    });
  });

  it("keeps nothing where file keeping is off, and says so", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId } = await addRecords(db);

      const sent = await sendDepartureReport(
        db,
        null,
        ani,
        leaveId,
        crypto.randomUUID(),
        photo(),
        LEAVING,
      );

      expect(sent).toEqual(NO_RETURN_PHOTO_STORAGE);
      expect(await departuresOf(db, leaveId)).toEqual([]);
    });
  });

  it("refuses what is not a JPEG picture", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId } = await addRecords(db);

      const sent = await sendDepartureReport(
        db,
        memoryStore(),
        ani,
        leaveId,
        crypto.randomUUID(),
        photo(new TextEncoder().encode("bukan gambar")),
        LEAVING,
      );

      expect(sent).toEqual({
        ok: false,
        error: RETURN_PHOTO_FAULTS["wrong-content"],
      });
    });
  });
});
