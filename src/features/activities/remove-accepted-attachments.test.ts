// Sample Tahun akademik of this file: 3422 to 3422.
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import { ROLE_IDS } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { activityClarifications, proofFileRemovals } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  type MemoryStore,
  memoryStore,
  storeFailingAfter,
} from "@/files/memory-store";
import { readAttendanceNumbers } from "./attendance-numbers";
import { CLARIFICATION_NOT_FOUND } from "./clarification-decision";
import type { ClarificationStatus } from "./clarification-reasons";
import { openClarificationFile } from "./open-clarification-file";
import {
  ATTACHMENT_NOT_REMOVABLE,
  ATTACHMENT_REMOVAL_STOPPED,
  ATTACHMENT_REMOVED,
  countKeptAcceptedAttachments,
  NO_ATTACHMENT_STORAGE,
  REMOVE_ATTACHMENT_NOT_ALLOWED,
  removeAcceptedAttachment,
  removeAllAcceptedAttachments,
} from "./remove-accepted-attachments";
import {
  addTestActivity,
  addTestActor,
  addTestClarification,
  addTestPeriods,
  addTestProgram,
  addTestSchedule,
  addTestStudentAccount,
  type TestStudentAccount,
} from "./test-records";

/*
 * This file's own sample values: the Tahun akademik 3422, the program
 * UJIHAPUSLAMPIRAN and the NIMs 9989550000 to 9989550099.
 */

const inTestDatabase = withTestDatabase();

const AT = new Date("3422-10-01T03:00:00Z");

interface Records {
  assessor: AccountForAccess;
  assessorId: string;
  scheduleId: string;
  programId: number;
}

/** Penilai Mahasiswa and a schedule clarifications are sent for. */
async function addRecords(db: Database): Promise<Records> {
  const assessor = await addTestActor(db, "Penilai Uji Hapus Lampiran", [
    "assessor",
  ]);
  const activityId = await addTestActivity(db, assessor.id);
  const periods = await addTestPeriods(db, 3422);
  const scheduleId = await addTestSchedule(db, {
    activityId,
    academicPeriodId: periods.oddId,
    changedBy: assessor.id,
    startsOn: "3422-09-10",
  });
  return {
    assessor: { ...assessor, studyProgramId: null, studentId: null },
    assessorId: assessor.id,
    scheduleId,
    programId: await addTestProgram(db, "UJIHAPUSLAMPIRAN"),
  };
}

/** A made-up student's clarification of a status, with a made-up paper kept in `store`. */
async function addAttachment(
  db: Database,
  records: Records,
  store: MemoryStore,
  nim: string,
  status: ClarificationStatus,
): Promise<{ id: string; key: string; student: TestStudentAccount }> {
  const student = await addTestStudentAccount(db, records.programId, {
    nim,
    name: "Mahasiswa Uji Hapus Lampiran",
    cohortYear: 3421,
  });
  const key = `clarification-files/uji-hapus-${nim}`;
  await store.put(key, {
    bytes: new Uint8Array([1]),
    contentType: "application/pdf",
  });
  const id = await addTestClarification(db, records.assessorId, {
    scheduleId: records.scheduleId,
    studentId: student.studentId,
    status,
    fileKey: key,
  });
  return { id, key, student };
}

async function storedOf(db: Database, id: string) {
  const [row] = await db
    .select()
    .from(activityClarifications)
    .where(eq(activityClarifications.id, id));
  return row;
}

describe("removeAcceptedAttachment", () => {
  it("removes the attachment of an accepted clarification, which keeps its decision", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const file = await addAttachment(
        db,
        records,
        store,
        "9989550001",
        "accepted",
      );

      const answer = await removeAcceptedAttachment(
        db,
        store,
        records.assessor,
        file.id,
        AT,
      );

      expect(answer.state).toEqual({ error: null, done: ATTACHMENT_REMOVED });
      expect(answer.card).toMatchObject({
        id: file.id,
        status: "accepted",
        file: null,
        removed: "Berkas sudah dihapus pada 1 Okt 3422.",
        decision: { result: "Diterima sebagai hadir" },
      });
      expect(store.files.has(file.key)).toBe(false);
      expect(await storedOf(db, file.id)).toMatchObject({
        status: "accepted",
        acceptedAs: "valid",
        fileKey: null,
        fileRemovedAt: AT,
        decidedBy: records.assessorId,
      });
    });
  });

  it.each<ClarificationStatus>(["submitted", "rejected"])(
    "refuses the attachment of a clarification that is %s, and keeps it",
    async (status) => {
      await inTestDatabase(async (db) => {
        const records = await addRecords(db);
        const store = memoryStore();
        const file = await addAttachment(
          db,
          records,
          store,
          "9989550002",
          status,
        );

        const answer = await removeAcceptedAttachment(
          db,
          store,
          records.assessor,
          file.id,
          AT,
        );

        expect(answer.state.error).toBe(ATTACHMENT_NOT_REMOVABLE);
        expect(store.files.has(file.key)).toBe(true);
        expect(await storedOf(db, file.id)).toMatchObject({
          status,
          fileKey: file.key,
          fileRemovedAt: null,
        });
      });
    },
  );

  it("refuses a clarification that does not exist, or a key of the wrong shape", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      for (const id of ["00000000-0000-4000-8000-000000000000", "x'; --"]) {
        const answer = await removeAcceptedAttachment(
          db,
          memoryStore(),
          records.assessor,
          id,
          AT,
        );
        expect(answer).toEqual({
          state: { error: CLARIFICATION_NOT_FOUND, done: null },
          card: null,
        });
      }
    });
  });

  it("removes nothing where there is no file storage", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const file = await addAttachment(
        db,
        records,
        store,
        "9989550003",
        "accepted",
      );

      const answer = await removeAcceptedAttachment(
        db,
        null,
        records.assessor,
        file.id,
        AT,
      );

      expect(answer.state.error).toBe(NO_ATTACHMENT_STORAGE);
      expect((await storedOf(db, file.id))?.fileRemovedAt).toBeNull();
    });
  });

  it("leaves the attachment marked when the storage stops, and the next press finishes it", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const file = await addAttachment(
        db,
        records,
        store,
        "9989550004",
        "accepted",
      );

      const stopped = await removeAcceptedAttachment(
        db,
        storeFailingAfter(store, 0),
        records.assessor,
        file.id,
        AT,
      );

      expect(stopped.state.error).toBe(ATTACHMENT_REMOVAL_STOPPED);
      expect(stopped.card?.removed).not.toBeNull();
      expect(store.files.has(file.key)).toBe(true);
      expect(await storedOf(db, file.id)).toMatchObject({
        fileKey: file.key,
        fileRemovedAt: AT,
      });

      const finished = await removeAcceptedAttachment(
        db,
        store,
        records.assessor,
        file.id,
        new Date("3422-10-02T03:00:00Z"),
      );

      expect(finished.state.done).toBe(ATTACHMENT_REMOVED);
      expect(store.files.has(file.key)).toBe(false);
      expect(await storedOf(db, file.id)).toMatchObject({
        fileKey: null,
        fileRemovedAt: AT,
      });
    });
  });
});

describe("removeAllAcceptedAttachments", () => {
  it("removes every accepted attachment still kept, and no other", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const accepted = [
        await addAttachment(db, records, store, "9989550011", "accepted"),
        await addAttachment(db, records, store, "9989550012", "accepted"),
      ];
      const others = [
        await addAttachment(db, records, store, "9989550013", "submitted"),
        await addAttachment(db, records, store, "9989550014", "rejected"),
      ];
      expect(await countKeptAcceptedAttachments(db)).toBe(2);

      const removed = await removeAllAcceptedAttachments(
        db,
        store,
        records.assessor,
        AT,
      );

      expect(removed).toEqual({ ok: true, value: 2 });
      for (const file of accepted) {
        expect(store.files.has(file.key)).toBe(false);
        expect(await storedOf(db, file.id)).toMatchObject({
          status: "accepted",
          fileKey: null,
          fileRemovedAt: AT,
        });
      }
      for (const file of others) {
        expect(store.files.has(file.key)).toBe(true);
        expect((await storedOf(db, file.id))?.fileRemovedAt).toBeNull();
      }
      expect(await countKeptAcceptedAttachments(db)).toBe(0);
    });
  });

  it("removes nothing the second time", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      await addAttachment(db, records, store, "9989550021", "accepted");
      await removeAllAcceptedAttachments(db, store, records.assessor, AT);

      const again = await removeAllAcceptedAttachments(
        db,
        store,
        records.assessor,
        AT,
      );

      expect(again).toEqual({ ok: true, value: 0 });
    });
  });

  it("removes nothing where there is no file storage", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const file = await addAttachment(
        db,
        records,
        store,
        "9989550031",
        "accepted",
      );

      const removed = await removeAllAcceptedAttachments(
        db,
        null,
        records.assessor,
        AT,
      );

      expect(removed).toEqual({ ok: false, error: NO_ATTACHMENT_STORAGE });
      expect((await storedOf(db, file.id))?.fileRemovedAt).toBeNull();
    });
  });

  it("leaves every attachment it did not remove marked, still counted, and the next press finishes them", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const files = [
        await addAttachment(db, records, store, "9989550041", "accepted"),
        await addAttachment(db, records, store, "9989550042", "accepted"),
      ];

      const stopped = await removeAllAcceptedAttachments(
        db,
        storeFailingAfter(store, 1),
        records.assessor,
        AT,
      );

      expect(stopped).toEqual({
        ok: false,
        error: ATTACHMENT_REMOVAL_STOPPED,
      });
      for (const file of files) {
        expect((await storedOf(db, file.id))?.fileRemovedAt).toEqual(AT);
      }
      expect(await countKeptAcceptedAttachments(db)).toBe(2);

      const finished = await removeAllAcceptedAttachments(
        db,
        store,
        records.assessor,
        AT,
      );

      expect(finished.ok).toBe(true);
      for (const file of files) {
        expect(store.files.has(file.key)).toBe(false);
        expect((await storedOf(db, file.id))?.fileKey).toBeNull();
      }
      expect(await countKeptAcceptedAttachments(db)).toBe(0);
    });
  });
});

/** An account of each role, and the student who sent the file. */
function everyAccount(
  actorId: string,
  student: AccountForAccess,
): AccountForAccess[] {
  const roles = ROLE_IDS.map((role) => ({
    id: actorId,
    roles: [role],
    studyProgramId: null,
    studentId: null,
  }));
  return [...roles, student];
}

describe("the log of removed attachments", () => {
  it("gets one line for a press: who, when, how many clarification attachments, and no days and no student", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const file = await addAttachment(
        db,
        records,
        store,
        "9989550051",
        "accepted",
      );

      await removeAcceptedAttachment(db, store, records.assessor, file.id, AT);

      const lines = await db.select().from(proofFileRemovals);
      expect(lines).toEqual([
        {
          id: expect.any(String),
          removedBy: records.assessorId,
          removedAt: AT,
          keepDays: null,
          attendancePhotos: 0,
          sikuPhotos: 0,
          returnPhotos: 0,
          activityClarificationFiles: 1,
          dormClarificationFiles: 0,
          appealProofs: 0,
          cleaningPhotos: 0,
          damagePhotos: 0,
        },
      ]);
      expect(JSON.stringify(lines)).not.toContain(
        "Mahasiswa Uji Hapus Lampiran",
      );
    });
  });

  it("gets no line when nothing went", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      await removeAllAcceptedAttachments(
        db,
        memoryStore(),
        records.assessor,
        AT,
      );

      expect(await db.select().from(proofFileRemovals)).toEqual([]);
    });
  });
});

describe("a removal of attachments by anyone but Penilai Mahasiswa", () => {
  it.each(ROLE_IDS.filter((role) => role !== "assessor"))(
    "is refused for %s, and removes nothing and logs nothing",
    async (role) => {
      await inTestDatabase(async (db) => {
        const records = await addRecords(db);
        const store = memoryStore();
        const file = await addAttachment(
          db,
          records,
          store,
          "9989550061",
          "accepted",
        );
        const other = await addTestActor(db, "Pegawai Uji Lain", [role]);
        const account = { ...other, studyProgramId: null, studentId: null };

        const one = await removeAcceptedAttachment(
          db,
          store,
          account,
          file.id,
          AT,
        );
        const all = await removeAllAcceptedAttachments(db, store, account, AT);

        expect(one).toEqual({
          state: { error: REMOVE_ATTACHMENT_NOT_ALLOWED, done: null },
          card: null,
        });
        expect(all).toEqual({
          ok: false,
          error: REMOVE_ATTACHMENT_NOT_ALLOWED,
        });
        expect(store.files.has(file.key)).toBe(true);
        expect((await storedOf(db, file.id))?.fileRemovedAt).toBeNull();
        expect(await db.select().from(proofFileRemovals)).toEqual([]);
      });
    },
  );
});

describe("a removed attachment", () => {
  it("is not found by its old link, for every role and for its student", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const file = await addAttachment(
        db,
        records,
        store,
        "9989550071",
        "accepted",
      );
      expect(
        (await openClarificationFile(db, store, records.assessor, file.id)).ok,
      ).toBe(true);

      await removeAcceptedAttachment(db, store, records.assessor, file.id, AT);

      for (const account of everyAccount(records.assessorId, file.student)) {
        const opened = await openClarificationFile(db, store, account, file.id);
        expect(opened.ok).toBe(false);
      }
      expect(
        await openClarificationFile(db, store, records.assessor, file.id),
      ).toEqual({ ok: false, refusal: "not-found" });
    });
  });

  it("leaves the attendance numbers and Nilai kehadiran as they were", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      await addAttachment(db, records, store, "9989550081", "accepted");
      const numbers = () =>
        readAttendanceNumbers(
          db,
          sql`true`,
          { kind: "ppks", level: null },
          "3422-10-01",
        );
      const before = await numbers();

      await removeAllAcceptedAttachments(db, store, records.assessor, AT);

      expect(await numbers()).toEqual(before);
    });
  });
});
