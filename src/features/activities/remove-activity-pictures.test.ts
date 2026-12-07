// Sample Tahun akademik of this file: 7800 to 7800.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { activityAttendances } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { type MemoryStore, memoryStore } from "@/files/memory-store";
import { removeClosedPhotos } from "./remove-activity-pictures";
import { removeSchedule } from "./remove-schedule";
import {
  addTestActivity,
  addTestActor,
  addTestAttendance,
  addTestClarification,
  addTestPeriods,
  addTestProgram,
  addTestSchedule,
  addTestStudentAccount,
  type TestActor,
} from "./test-records";

/*
 * This file's own sample values: the Tahun akademik 7800, the program
 * UJIHAPUSFOTOKEG and the NIMs 9978000000 to 9978000099.
 */

const inTestDatabase = withTestDatabase();

/**
 * Held on 1 September with an upload range of 1 hari: a clarification
 * may be sent up to 9 September.
 */
const HELD_ON = "7800-09-01";
const LAST_CLARIFICATION_DAY = "7800-09-09";
const DAY_AFTER = "7800-09-10";
const PHOTO_KEY = "attendance-photos/uji-hapus-foto-kegiatan";

interface Records {
  staff: TestActor;
  studentId: string;
  scheduleId: string;
  store: MemoryStore;
}

async function addRecords(db: Database): Promise<Records> {
  const staff = await addTestActor(db, "Pegawai Uji Hapus Foto Kegiatan", [
    "upk_staff",
  ]);
  const activityId = await addTestActivity(db, staff.id);
  const periods = await addTestPeriods(db, 7800);
  const programId = await addTestProgram(db, "UJIHAPUSFOTOKEG");
  const student = await addTestStudentAccount(db, programId, {
    nim: "9978000001",
    name: "Mahasiswa Uji Hapus Foto Kegiatan",
    cohortYear: 7799,
  });
  const scheduleId = await addTestSchedule(db, {
    activityId,
    academicPeriodId: periods.oddId,
    changedBy: staff.id,
    startsOn: HELD_ON,
  });
  const store = memoryStore();
  await store.put(PHOTO_KEY, {
    bytes: new Uint8Array([1]),
    contentType: "image/jpeg",
  });
  return { staff, studentId: student.studentId, scheduleId, store };
}

function addPhoto(
  db: Database,
  records: Records,
  status: "waiting" | "rejected",
): Promise<string> {
  return addTestAttendance(db, records.staff.id, {
    scheduleId: records.scheduleId,
    studentId: records.studentId,
    status,
    photoKey: PHOTO_KEY,
    decidedAt: status === "waiting" ? null : new Date("7800-09-02T03:00:00Z"),
  });
}

async function storedPhoto(db: Database, id: string) {
  const [kept] = await db
    .select({
      photoKey: activityAttendances.photoKey,
      removedFor: activityAttendances.fileRemovedFor,
    })
    .from(activityAttendances)
    .where(eq(activityAttendances.id, id));
  return kept;
}

const KEPT = { photoKey: PHOTO_KEY, removedFor: null };
const CLOSED = { photoKey: null, removedFor: "clarification_closed" };

describe("removing rejected photos", () => {
  it("keeps a rejected photo up to the last day a clarification may be sent, and removes it the day after", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await addPhoto(db, records, "rejected");

      await removeClosedPhotos(db, records.store, LAST_CLARIFICATION_DAY);
      expect(await storedPhoto(db, id)).toEqual(KEPT);
      expect(records.store.files.has(PHOTO_KEY)).toBe(true);

      await removeClosedPhotos(db, records.store, DAY_AFTER);
      expect(await storedPhoto(db, id)).toEqual(CLOSED);
      expect(records.store.files.has(PHOTO_KEY)).toBe(false);
    });
  });

  it("removes a rejected photo once a clarification sent after it is decided, while the time is still open", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await addPhoto(db, records, "rejected");
      await addTestClarification(db, records.staff.id, {
        scheduleId: records.scheduleId,
        studentId: records.studentId,
        status: "rejected",
        note: "Lampiran tidak terbaca.",
        decidedAt: new Date("7800-09-04T03:00:00Z"),
      });

      await removeClosedPhotos(db, records.store, "7800-09-05");

      expect(await storedPhoto(db, id)).toEqual(CLOSED);
    });
  });

  it("keeps a rejected photo whose only decided clarification was decided before it, and one that waits", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const rejected = await addPhoto(db, records, "rejected");
      await addTestClarification(db, records.staff.id, {
        scheduleId: records.scheduleId,
        studentId: records.studentId,
        status: "rejected",
        note: "Lampiran tidak terbaca.",
        decidedAt: new Date("7800-09-01T09:00:00Z"),
      });
      await db
        .update(activityAttendances)
        .set({ photoKey: `${PHOTO_KEY}-tolak` })
        .where(eq(activityAttendances.id, rejected));
      const waiting = await addPhoto(db, records, "waiting");

      await removeClosedPhotos(db, records.store, "7800-09-05");

      expect((await storedPhoto(db, rejected))?.removedFor).toBeNull();
      expect(await storedPhoto(db, waiting)).toEqual(KEPT);
    });
  });
});

describe("Hapus jadwal", () => {
  it("removes the photos of the schedule that still wait, and leaves a rejected one to its clarification time", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const waiting = await addPhoto(db, records, "waiting");
      const rejected = await addTestAttendance(db, records.staff.id, {
        scheduleId: records.scheduleId,
        studentId: records.studentId,
        status: "rejected",
        photoKey: `${PHOTO_KEY}-tolak`,
      });

      const removed = await removeSchedule(
        db,
        records.staff,
        records.scheduleId,
        records.store,
      );

      expect(removed.ok).toBe(true);
      expect(await storedPhoto(db, waiting)).toEqual({
        photoKey: null,
        removedFor: "schedule_removed",
      });
      expect(records.store.files.has(PHOTO_KEY)).toBe(false);
      expect((await storedPhoto(db, rejected))?.removedFor).toBeNull();
    });
  });
});
