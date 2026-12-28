// Sample NIMs of this file: 9990080200 to 9990080299.
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  dormActivities,
  dormActivityErasures,
  dormActivityVersions,
  dormAttendanceChanges,
  dormAttendanceCounts,
  dormAttendanceMarks,
  dormClarificationChanges,
  dormClarifications,
  dormFloorAttendances,
  dormViolations,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { memoryStore } from "@/files/memory-store";
import {
  ACTIVITY_NOT_FOUND,
  CLARIFICATION_WAITING,
  COUNTED_DAYS_CHANGED,
  ERASE_NOT_ALLOWED,
} from "./activity-messages";
import { eraseActivity, readCountedDays } from "./erase-activity";
import { addTestActivity } from "./test-activities";
import { addTestClarification, addTestCount } from "./test-clarifications";
import { addTestActor, type TestActor } from "./test-records";
import { addTestViolation } from "./test-violations";

const inTestDatabase = withTestDatabase();

const FILE_KEY = "klarifikasi-asrama/uji-hapus-riwayat.pdf";

interface Records {
  sisfo: TestActor;
  activityId: string;
  countIds: string[];
  clarificationId: string;
  studentId: string;
}

/**
 * A daily activity counted on two days, with a log line for each count,
 * a floor saved on one of them, and a closed clarification with its file
 * and a log line.
 */
async function addRecords(db: Database): Promise<Records> {
  const sisfo = await addTestActor(db, "Kabid Sisfo Uji Hapus", [
    "bam_kabid_sisfo",
  ]);
  const program = await addTestProgram(db, "Prodi Uji Hapus Riwayat");
  const studentId = await addTestStudent(db, program, {
    nim: "9990080201",
    name: "Penghuni Uji Hapus",
  });
  const activityId = await addTestActivity(db, sisfo.id, {
    daysOff: ["2026-10-20"],
  });
  const countIds: string[] = [];
  for (const day of ["2026-10-12", "2026-10-13"]) {
    const countId = await addTestCount(db, {
      activityId,
      day,
      byId: sisfo.id,
      marks: { [studentId]: { isAbsent: true, note: "" } },
    });
    await db.insert(dormAttendanceChanges).values({
      countId,
      changedBy: sisfo.id,
      marksAfter: { [studentId]: { isAbsent: true, note: "" } },
    });
    countIds.push(countId);
  }
  await db.insert(dormFloorAttendances).values({
    countId: countIds[0] ?? "",
    dorm: "cipta_bakti",
    floor: 2,
    savedBy: sisfo.id,
    savedAt: new Date(),
  });
  const clarificationId = await addTestClarification(db, sisfo.id, {
    countId: countIds[0] ?? "",
    studentId,
    status: "closed",
    fileKey: FILE_KEY,
  });
  await db.insert(dormClarificationChanges).values({
    clarificationId,
    changedBy: sisfo.id,
    statusBefore: "submitted",
    statusAfter: "closed",
    note: "Ditutup uji",
  });
  return { sisfo, activityId, countIds, clarificationId, studentId };
}

async function rowsOf(db: Database) {
  const [activities, versions, counts, marks, changes, floors] =
    await Promise.all([
      db.select().from(dormActivities),
      db.select().from(dormActivityVersions),
      db.select().from(dormAttendanceCounts),
      db.select().from(dormAttendanceMarks),
      db.select().from(dormAttendanceChanges),
      db.select().from(dormFloorAttendances),
    ]);
  const [clarifications, clarificationChanges] = await Promise.all([
    db.select().from(dormClarifications),
    db.select().from(dormClarificationChanges),
  ]);
  return {
    activities: activities.length,
    versions: versions.length,
    counts: counts.length,
    marks: marks.length,
    changes: changes.length,
    floors: floors.length,
    clarifications: clarifications.length,
    clarificationChanges: clarificationChanges.length,
  };
}

describe("eraseActivity", () => {
  it("removes the activity with its counts, floors, clarifications, log lines and files, and keeps who, when, its name and how many dates", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, activityId } = await addRecords(db);
      const store = memoryStore();
      await store.put(FILE_KEY, {
        bytes: new Uint8Array([1]),
        contentType: "application/pdf",
      });

      expect(await readCountedDays(db)).toEqual({ [activityId]: 2 });
      const erased = await eraseActivity(db, store, sisfo, activityId, 2);

      expect(erased).toEqual({
        ok: true,
        value: { name: "Apel pagi uji", countedDays: 2 },
      });
      expect(await rowsOf(db)).toEqual({
        activities: 0,
        versions: 0,
        counts: 0,
        marks: 0,
        changes: 0,
        floors: 0,
        clarifications: 0,
        clarificationChanges: 0,
      });
      expect(store.files.has(FILE_KEY)).toBe(false);
      const [line] = await db.select().from(dormActivityErasures);
      expect(line).toMatchObject({
        activityId,
        activityName: "Apel pagi uji",
        countedDays: 2,
        erasedBy: sisfo.id,
      });
    });
  });

  it("leaves a violation scheduled from one of its counts, which then names no count", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, activityId, countIds, studentId } = await addRecords(db);
      const violationId = await addTestViolation(
        db,
        studentId,
        sisfo.id,
        "2026-10-12",
        { attendanceCountId: countIds[0] },
      );

      const erased = await eraseActivity(db, null, sisfo, activityId, 2);

      expect(erased.ok).toBe(true);
      const kept = await db.select().from(dormViolations);
      expect(kept).toMatchObject([
        { id: violationId, studentId, attendanceCountId: null },
      ]);
    });
  });

  it("refuses while a clarification of it waits for a decision, and keeps everything", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, activityId, countIds, studentId } = await addRecords(db);
      await addTestClarification(db, sisfo.id, {
        countId: countIds[1] ?? "",
        studentId,
        status: "verified",
      });

      const erased = await eraseActivity(db, null, sisfo, activityId, 2);

      expect(erased).toEqual(CLARIFICATION_WAITING);
      expect((await rowsOf(db)).counts).toBe(2);
      expect(await db.select().from(dormActivityErasures)).toEqual([]);
    });
  });

  it("refuses when the counted dates are no longer those the question named", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, activityId } = await addRecords(db);

      expect(await eraseActivity(db, null, sisfo, activityId, 1)).toEqual(
        COUNTED_DAYS_CHANGED,
      );
      expect((await rowsOf(db)).activities).toBe(1);
    });
  });

  it("removes an activity never counted, and answers an unknown one as not found", async () => {
    await inTestDatabase(async (db) => {
      const sisfo = await addTestActor(db, "Kabid Sisfo Uji Kosong", [
        "bam_kabid_sisfo",
      ]);
      const id = await addTestActivity(db, sisfo.id);

      expect(await eraseActivity(db, null, sisfo, id, 0)).toMatchObject({
        ok: true,
        value: { countedDays: 0 },
      });
      expect(await eraseActivity(db, null, sisfo, id, 0)).toEqual(
        ACTIVITY_NOT_FOUND,
      );
    });
  });

  it.each<RoleId>(["bam_bphk", "dorm_manager", "bam_compliance"])(
    "refuses %s, even when sent by hand, and keeps everything",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { activityId } = await addRecords(db);
        const other = await addTestActor(db, "Akun Uji Tanpa Hak", [role]);

        const erased = await eraseActivity(db, null, other, activityId, 2);

        expect(erased).toEqual(ERASE_NOT_ALLOWED);
        expect((await rowsOf(db)).activities).toBe(1);
      });
    },
  );
});

/** In a transaction of its own, so a refusal does not end the check's. */
function inOwnTransaction(
  db: Database,
  work: (tx: Database) => Promise<unknown>,
) {
  return db.transaction(async (tx) => {
    await work(tx);
  });
}

describe("the log lines of a count and of a clarification", () => {
  it("still cannot be deleted without a line of the log of activities removed with their history", async () => {
    await inTestDatabase(async (db) => {
      const { countIds, clarificationId } = await addRecords(db);

      await expect(
        inOwnTransaction(db, (tx) =>
          tx
            .delete(dormAttendanceChanges)
            .where(eq(dormAttendanceChanges.countId, countIds[0] ?? "")),
        ),
      ).rejects.toThrow();
      await expect(
        inOwnTransaction(db, (tx) =>
          tx
            .delete(dormClarificationChanges)
            .where(
              eq(dormClarificationChanges.clarificationId, clarificationId),
            ),
        ),
      ).rejects.toThrow();
    });
  });

  it("cannot be deleted for an activity erased in another transaction", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, activityId, countIds } = await addRecords(db);
      await db.insert(dormActivityErasures).values({
        activityId,
        activityName: "Apel pagi uji",
        countedDays: 2,
        erasedBy: sisfo.id,
        erasedAt: new Date("2026-10-01T00:00:00Z"),
      });

      await expect(
        inOwnTransaction(db, (tx) =>
          tx
            .delete(dormAttendanceChanges)
            .where(eq(dormAttendanceChanges.countId, countIds[0] ?? "")),
        ),
      ).rejects.toThrow();
    });
  });
});

describe("the log of activities removed with their history", () => {
  it("refuses a change, a deletion and being emptied", async () => {
    await inTestDatabase(async (db) => {
      const sisfo = await addTestActor(db, "Kabid Sisfo Uji Log", [
        "bam_kabid_sisfo",
      ]);
      await db.insert(dormActivityErasures).values({
        activityId: sisfo.id,
        activityName: "Kegiatan uji",
        countedDays: 0,
        erasedBy: sisfo.id,
      });

      await expect(
        inOwnTransaction(db, (tx) =>
          tx.update(dormActivityErasures).set({ countedDays: 1 }),
        ),
      ).rejects.toThrow();
      await expect(
        inOwnTransaction(db, (tx) => tx.delete(dormActivityErasures)),
      ).rejects.toThrow();
      await expect(
        inOwnTransaction(db, (tx) =>
          tx.execute(sql`truncate ${dormActivityErasures}`),
        ),
      ).rejects.toThrow();
    });
  });
});
