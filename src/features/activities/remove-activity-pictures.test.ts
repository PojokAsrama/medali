// Sample Tahun akademik of this file: 7800 to 7800.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  activityAttendances,
  activityClarifications,
  semesterClosings,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  type MemoryStore,
  memoryStore,
  unreachableStore,
} from "@/files/memory-store";
import {
  removeClosedPhotos,
  removeDueActivityPictures,
  removeValidatedPhotos,
} from "./remove-activity-pictures";
import { removeSchedule } from "./remove-schedule";
import {
  countKeptValidatedPhotos,
  removeAllValidatedPhotos,
} from "./remove-validated-photos";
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
 * UJIHAPUSFOTOKEG and the NIMs 9978100000 to 9978100099.
 */

const inTestDatabase = withTestDatabase();

/**
 * Held on 1 September with an upload range of 1 hari, in Ganjil 7800: a
 * clarification may be sent up to 31 January 7801, its last day.
 */
const HELD_ON = "7800-09-01";
const LAST_CLARIFICATION_DAY = "7801-01-31";
const DAY_AFTER = "7801-02-01";
const PHOTO_KEY = "attendance-photos/uji-hapus-foto-kegiatan";

interface Records {
  staff: TestActor;
  periodId: string;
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
    nim: "9978100001",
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
  return {
    staff,
    periodId: periods.oddId,
    studentId: student.studentId,
    scheduleId,
    store,
  };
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

/*
 * Written here, in a check, because only the closing itself may add a
 * closing in the app's code.
 */
/** Closes a period with "Tutup semester" at a moment, with made-up weights and counts. */
async function addTestClosing(
  db: Database,
  periodId: string,
  closedBy: string,
  closedAt: Date,
): Promise<void> {
  await db.insert(semesterClosings).values({
    periodId,
    closedBy,
    closedAt,
    attendanceWeight: 25,
    mentoringWeight: 25,
    sikuWeight: 25,
    skpmWeight: 25,
    aFrom: 85,
    bFrom: 70,
    cFrom: 60,
    dFrom: 50,
    passLetter: "B",
    students: 0,
    complete: 0,
    incomplete: 0,
  });
}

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

  it("removes a rejected photo from the day its semester was closed with Tutup semester, before its last day", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await addPhoto(db, records, "rejected");
      const closedAt = new Date("7800-12-20T03:00:00Z");
      await addTestClosing(db, records.periodId, records.staff.id, closedAt);

      await removeClosedPhotos(db, records.store, "7800-12-19");
      expect(await storedPhoto(db, id)).toEqual(KEPT);

      await removeClosedPhotos(db, records.store, "7800-12-20");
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
        sentAt: new Date("7800-09-03T03:00:00Z"),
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

describe("a clarification about an earlier photo", () => {
  it("does not remove a newer rejected photo when it is decided after that rejection, as a clarification may still be sent for it", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await addTestClarification(db, records.staff.id, {
        scheduleId: records.scheduleId,
        studentId: records.studentId,
        status: "rejected",
        note: "Lampiran tidak terbaca.",
        sentAt: new Date("7800-09-01T09:00:00Z"),
        decidedAt: new Date("7800-09-04T03:00:00Z"),
      });
      const newer = await addPhoto(db, records, "rejected");

      await removeClosedPhotos(db, records.store, "7800-09-05");

      expect(await storedPhoto(db, newer)).toEqual(KEPT);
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

describe("removeDueActivityPictures, at each start of the app", () => {
  it("removes every picture that is no longer needed, those decided before among them, and finishes one a failed storage left marked", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { store } = records;
      const keys = ["sah", "tolak", "lampiran", "tertunda"].map(
        (name) => `${PHOTO_KEY}-${name}`,
      );
      for (const key of keys) {
        await store.put(key, { bytes: new Uint8Array([1]), contentType: "" });
      }
      const [validKey, rejectedKey, paperKey, markedKey] = keys;
      const of = {
        scheduleId: records.scheduleId,
        studentId: records.studentId,
      };
      const valid = await addTestAttendance(db, records.staff.id, {
        ...of,
        status: "valid",
        photoKey: validKey,
        decidedAt: new Date("7800-09-02T03:00:00Z"),
      });
      const rejected = await addTestAttendance(db, records.staff.id, {
        ...of,
        status: "rejected",
        photoKey: rejectedKey,
        decidedAt: new Date("7800-09-02T03:00:00Z"),
      });
      const marked = await addTestAttendance(db, records.staff.id, {
        ...of,
        status: "dispensation",
        photoKey: markedKey,
        fileRemovedAt: new Date("7800-09-02T03:00:00Z"),
        fileRemovedFor: "validated",
      });
      const paper = await addTestClarification(db, records.staff.id, {
        ...of,
        status: "accepted",
        fileKey: paperKey,
        decidedAt: new Date("7800-09-01T03:00:00Z"),
      });

      const said = await removeDueActivityPictures(
        db,
        store,
        new Date(`${DAY_AFTER}T03:00:00Z`),
      );

      expect(said).toBe(
        "Kegiatan karakter pictures that are no longer needed are removed.",
      );
      expect(await storedPhoto(db, valid)).toEqual({
        photoKey: null,
        removedFor: "validated",
      });
      expect(await storedPhoto(db, rejected)).toEqual(CLOSED);
      expect(await storedPhoto(db, marked)).toEqual({
        photoKey: null,
        removedFor: "validated",
      });
      const [kept] = await db
        .select({
          fileKey: activityClarifications.fileKey,
          removedFor: activityClarifications.fileRemovedFor,
        })
        .from(activityClarifications)
        .where(eq(activityClarifications.id, paper));
      expect(kept).toEqual({
        fileKey: null,
        removedFor: "clarification_decided",
      });
      expect(store.files.size).toBe(1);
    });
  });

  it("leaves a picture marked as old proof to Berkas bukti", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await addPhoto(db, records, "waiting");
      await db
        .update(activityAttendances)
        .set({ fileRemovedAt: new Date() })
        .where(eq(activityAttendances.id, id));

      await removeDueActivityPictures(
        db,
        records.store,
        new Date(`${DAY_AFTER}T03:00:00Z`),
      );

      expect(await storedPhoto(db, id)).toEqual(KEPT);
      expect(records.store.files.has(PHOTO_KEY)).toBe(true);
    });
  });

  it("removes nothing and says so where the file storage settings are empty", async () => {
    await inTestDatabase(async (db) => {
      expect(await removeDueActivityPictures(db, null, new Date())).toBe(
        "The file storage settings are empty; no Kegiatan karakter picture is removed.",
      );
    });
  });
});

describe("alongside Hapus semua foto tervalidasi", () => {
  it("leaves it nothing to count for a photo removed at once, and finishes with it one a stopped storage left marked", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await addPhoto(db, records, "waiting");
      await db
        .update(activityAttendances)
        .set({
          status: "valid",
          decidedAt: new Date(),
          decidedBy: records.staff.id,
        })
        .where(eq(activityAttendances.id, id));
      await removeValidatedPhotos(db, unreachableStore());
      expect(await countKeptValidatedPhotos(db)).toBe(1);

      const staff = { ...records.staff, studyProgramId: null, studentId: null };
      const pressed = await removeAllValidatedPhotos(
        db,
        records.store,
        staff,
        new Date(),
      );

      expect(pressed).toEqual({ ok: true, value: 1 });
      expect(await storedPhoto(db, id)).toEqual({
        photoKey: null,
        removedFor: "validated",
      });
      expect(await countKeptValidatedPhotos(db)).toBe(0);
      await removeValidatedPhotos(db, records.store);
      expect(records.store.files.has(PHOTO_KEY)).toBe(false);
    });
  });
});
