// Sample Tahun akademik of this file: 3421 to 3421.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { activityAttendances } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  type MemoryStore,
  memoryStore,
  storeFailingAfter,
} from "@/files/memory-store";
import type { AttendanceStatus } from "./attendance-status";
import { CARD_NOT_FOUND } from "./decide-attendance";
import {
  countKeptValidatedPhotos,
  NO_PHOTO_STORAGE,
  PHOTO_NOT_REMOVABLE,
  PHOTO_REMOVAL_STOPPED,
  PHOTO_REMOVED,
  removeAllValidatedPhotos,
  removeValidatedPhoto,
} from "./remove-validated-photos";
import {
  addTestActivity,
  addTestActor,
  addTestAttendance,
  addTestPeriods,
  addTestProgram,
  addTestSchedule,
  addTestStudentAccount,
} from "./test-records";

/*
 * This file's own sample values: the Tahun akademik 3421, the program
 * UJIHAPUSFOTO and the NIMs 9989540000 to 9989540099.
 */

const inTestDatabase = withTestDatabase();

const AT = new Date("3421-10-01T03:00:00Z");

interface Records {
  staff: AccountForAccess;
  scheduleId: string;
  staffId: string;
  programId: number;
}

/** Pegawai UPK and a schedule photos are sent for. */
async function addRecords(db: Database): Promise<Records> {
  const staff = await addTestActor(db, "Pegawai Uji Hapus Foto", ["upk_staff"]);
  const activityId = await addTestActivity(db, staff.id);
  const periods = await addTestPeriods(db, 3421);
  const scheduleId = await addTestSchedule(db, {
    activityId,
    academicPeriodId: periods.oddId,
    changedBy: staff.id,
    startsOn: "3421-09-10",
  });
  return {
    staff: { ...staff, studyProgramId: null, studentId: null },
    scheduleId,
    staffId: staff.id,
    programId: await addTestProgram(db, "UJIHAPUSFOTO"),
  };
}

/** A made-up student's attendance of a status, with a photo kept in `store`. */
async function addPhoto(
  db: Database,
  records: Records,
  store: MemoryStore,
  nim: string,
  status: AttendanceStatus,
): Promise<{ id: string; key: string }> {
  const student = await addTestStudentAccount(db, records.programId, {
    nim,
    name: "Mahasiswa Uji Hapus Foto",
    cohortYear: 3420,
  });
  const key = `attendance-photos/uji-hapus-${nim}`;
  await store.put(key, {
    bytes: new Uint8Array([1]),
    contentType: "image/jpeg",
  });
  const id = await addTestAttendance(db, records.staffId, {
    scheduleId: records.scheduleId,
    studentId: student.studentId,
    status,
    photoKey: key,
  });
  return { id, key };
}

async function storedOf(db: Database, id: string) {
  const [row] = await db
    .select()
    .from(activityAttendances)
    .where(eq(activityAttendances.id, id));
  return row;
}

describe("removeValidatedPhoto", () => {
  it("removes the photo of a validated attendance, which stays Hadir with who validated it", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const photo = await addPhoto(db, records, store, "9989540001", "valid");

      const answer = await removeValidatedPhoto(
        db,
        store,
        records.staff,
        photo.id,
        AT,
      );

      expect(answer.state).toEqual({ error: null, done: PHOTO_REMOVED });
      expect(answer.card).toMatchObject({
        id: photo.id,
        status: "valid",
        hasPhoto: false,
        removed: "Berkas sudah dihapus pada 1 Okt 3421.",
        decidedBy: "Pegawai Uji Hapus Foto",
      });
      expect(store.files.has(photo.key)).toBe(false);
      const stored = await storedOf(db, photo.id);
      expect(stored).toMatchObject({
        status: "valid",
        photoKey: null,
        fileRemovedAt: AT,
        decidedBy: records.staffId,
      });
    });
  });

  it.each<AttendanceStatus>(["waiting", "rejected", "dispensation"])(
    "refuses the photo of an attendance that is %s, and keeps it",
    async (status) => {
      await inTestDatabase(async (db) => {
        const records = await addRecords(db);
        const store = memoryStore();
        const photo = await addPhoto(db, records, store, "9989540002", status);

        const answer = await removeValidatedPhoto(
          db,
          store,
          records.staff,
          photo.id,
          AT,
        );

        expect(answer.state.error).toBe(PHOTO_NOT_REMOVABLE);
        expect(store.files.has(photo.key)).toBe(true);
        expect(await storedOf(db, photo.id)).toMatchObject({
          status,
          photoKey: photo.key,
          fileRemovedAt: null,
        });
      });
    },
  );

  it("refuses an attendance that does not exist, or a key of the wrong shape", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();

      for (const id of ["00000000-0000-4000-8000-000000000000", "x'; --"]) {
        const answer = await removeValidatedPhoto(
          db,
          store,
          records.staff,
          id,
          AT,
        );
        expect(answer).toEqual({
          state: { error: CARD_NOT_FOUND, done: null },
          card: null,
        });
      }
    });
  });

  it("removes nothing where there is no file storage", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const photo = await addPhoto(db, records, store, "9989540003", "valid");

      const answer = await removeValidatedPhoto(
        db,
        null,
        records.staff,
        photo.id,
        AT,
      );

      expect(answer.state.error).toBe(NO_PHOTO_STORAGE);
      expect((await storedOf(db, photo.id))?.fileRemovedAt).toBeNull();
    });
  });

  it("leaves the photo marked when the storage stops, and the next press finishes it", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const photo = await addPhoto(db, records, store, "9989540004", "valid");

      const stopped = await removeValidatedPhoto(
        db,
        storeFailingAfter(store, 0),
        records.staff,
        photo.id,
        AT,
      );

      expect(stopped.state.error).toBe(PHOTO_REMOVAL_STOPPED);
      expect(stopped.card?.removed).not.toBeNull();
      expect(store.files.has(photo.key)).toBe(true);
      expect(await storedOf(db, photo.id)).toMatchObject({
        photoKey: photo.key,
        fileRemovedAt: AT,
      });

      const finished = await removeValidatedPhoto(
        db,
        store,
        records.staff,
        photo.id,
        new Date("3421-10-02T03:00:00Z"),
      );

      expect(finished.state.done).toBe(PHOTO_REMOVED);
      expect(store.files.has(photo.key)).toBe(false);
      expect(await storedOf(db, photo.id)).toMatchObject({
        photoKey: null,
        fileRemovedAt: AT,
      });
    });
  });
});

describe("removeAllValidatedPhotos", () => {
  it("removes every validated photo still kept, and no other", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const valid = [
        await addPhoto(db, records, store, "9989540011", "valid"),
        await addPhoto(db, records, store, "9989540012", "valid"),
      ];
      const others = [
        await addPhoto(db, records, store, "9989540013", "waiting"),
        await addPhoto(db, records, store, "9989540014", "rejected"),
        await addPhoto(db, records, store, "9989540015", "dispensation"),
      ];
      expect(await countKeptValidatedPhotos(db)).toBe(2);

      const removed = await removeAllValidatedPhotos(
        db,
        store,
        records.staff,
        AT,
      );

      expect(removed).toEqual({ ok: true, value: 2 });
      for (const photo of valid) {
        expect(store.files.has(photo.key)).toBe(false);
        expect(await storedOf(db, photo.id)).toMatchObject({
          status: "valid",
          photoKey: null,
          fileRemovedAt: AT,
        });
      }
      for (const photo of others) {
        expect(store.files.has(photo.key)).toBe(true);
        expect((await storedOf(db, photo.id))?.fileRemovedAt).toBeNull();
      }
      expect(await countKeptValidatedPhotos(db)).toBe(0);
    });
  });

  it("removes nothing the second time", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      await addPhoto(db, records, store, "9989540021", "valid");
      await removeAllValidatedPhotos(db, store, records.staff, AT);

      const again = await removeAllValidatedPhotos(
        db,
        store,
        records.staff,
        AT,
      );

      expect(again).toEqual({ ok: true, value: 0 });
    });
  });

  it("removes nothing where there is no file storage", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const photo = await addPhoto(db, records, store, "9989540031", "valid");

      const removed = await removeAllValidatedPhotos(
        db,
        null,
        records.staff,
        AT,
      );

      expect(removed).toEqual({ ok: false, error: NO_PHOTO_STORAGE });
      expect((await storedOf(db, photo.id))?.fileRemovedAt).toBeNull();
    });
  });

  it("leaves every photo it did not remove marked, still counted, and the next press finishes them", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const photos = [
        await addPhoto(db, records, store, "9989540041", "valid"),
        await addPhoto(db, records, store, "9989540042", "valid"),
      ];

      const stopped = await removeAllValidatedPhotos(
        db,
        storeFailingAfter(store, 1),
        records.staff,
        AT,
      );

      expect(stopped).toEqual({ ok: false, error: PHOTO_REMOVAL_STOPPED });
      for (const photo of photos) {
        expect((await storedOf(db, photo.id))?.fileRemovedAt).toEqual(AT);
      }
      expect(await countKeptValidatedPhotos(db)).toBe(2);

      const finished = await removeAllValidatedPhotos(
        db,
        store,
        records.staff,
        AT,
      );

      expect(finished.ok).toBe(true);
      for (const photo of photos) {
        expect(store.files.has(photo.key)).toBe(false);
        expect((await storedOf(db, photo.id))?.photoKey).toBeNull();
      }
      expect(await countKeptValidatedPhotos(db)).toBe(0);
    });
  });
});
