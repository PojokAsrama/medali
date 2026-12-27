// Sample NIMs of this file: 9985800000 to 9985800099.
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { addHealthActor } from "@/features/dorm/test-health";
import type { Database } from "./connect";
import { dormHealthStatusChanges, dormHealthStatuses } from "./schema";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

/** In a transaction of its own, so a refusal does not end the check's. */
function inOwnStep<Answer>(db: Database, step: (tx: Database) => Answer) {
  return db.transaction(async (tx) => step(tx));
}

async function addNamed(db: Database, nim: string) {
  const kepala = await addHealthActor(db, "Kepala Uji Status Sakit", [
    "head_of_unit",
  ]);
  const programId = await addTestProgram(db, `Prodi Uji Status ${nim}`);
  const studentId = await addTestStudent(db, programId, {
    nim,
    name: `Penghuni Uji Status ${nim}`,
    isSeedling: true,
  });
  return { studentId, by: kepala.id };
}

async function addLogLine(db: Database, nim: string): Promise<string> {
  const { studentId, by } = await addNamed(db, nim);
  const [line] = await db
    .insert(dormHealthStatusChanges)
    .values({
      studentId,
      statusBefore: null,
      statusAfter: "dorm_isolation",
      changedBy: by,
      changedAt: new Date(),
    })
    .returning({ id: dormHealthStatusChanges.id });
  if (!line) throw new Error("The log line was not added.");
  return line.id;
}

describe("a dorm health status", () => {
  it("is kept once per resident at most, with who changed it and when", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, by } = await addNamed(db, "9985800001");
      const changedAt = new Date("2026-11-20T03:00:00Z");
      const status = {
        studentId,
        status: "self_care" as const,
        changedBy: by,
        changedAt,
      };
      await db.insert(dormHealthStatuses).values(status);

      const [kept] = await db
        .select()
        .from(dormHealthStatuses)
        .where(eq(dormHealthStatuses.studentId, studentId));
      expect(kept).toEqual({
        ...status,
        roomId: null,
        removedBy: null,
        removedAt: null,
      });
      const again = inOwnStep(db, (tx) =>
        tx
          .insert(dormHealthStatuses)
          .values({ ...status, status: "recovered" }),
      );
      await expect(again).rejects.toThrow();
    });
  });

  it("refuses a value outside the six", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, by } = await addNamed(db, "9985800002");
      const kept = inOwnStep(db, (tx) =>
        tx.execute(sql`insert into ${dormHealthStatuses}
          (student_id, status, changed_by, changed_at)
          values (${studentId}, 'healthy', ${by}, now())`),
      );
      await expect(kept).rejects.toThrow();
    });
  });

  it("cannot be deleted, only changed to another status", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, by } = await addNamed(db, "9985800003");
      await db.insert(dormHealthStatuses).values({
        studentId,
        status: "recovered",
        changedBy: by,
        changedAt: new Date(),
      });

      const removal = inOwnStep(db, (tx) =>
        tx
          .delete(dormHealthStatuses)
          .where(eq(dormHealthStatuses.studentId, studentId)),
      );
      await expect(removal).rejects.toThrow();
      const emptying = inOwnStep(db, (tx) =>
        tx.execute(sql`truncate ${dormHealthStatuses}`),
      );
      await expect(emptying).rejects.toThrow();
    });
  });

  it("is marked removed with both who and when, or neither", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, by } = await addNamed(db, "9985800006");
      await db.insert(dormHealthStatuses).values({
        studentId,
        status: "self_care",
        changedBy: by,
        changedAt: new Date(),
      });
      const thisOne = eq(dormHealthStatuses.studentId, studentId);

      const half = inOwnStep(db, (tx) =>
        tx
          .update(dormHealthStatuses)
          .set({ removedAt: new Date() })
          .where(thisOne),
      );
      await expect(half).rejects.toThrow();
      const removedAt = new Date();
      await db
        .update(dormHealthStatuses)
        .set({ removedAt, removedBy: by })
        .where(thisOne);
      const [kept] = await db
        .select({
          removedAt: dormHealthStatuses.removedAt,
          removedBy: dormHealthStatuses.removedBy,
        })
        .from(dormHealthStatuses)
        .where(thisOne);
      expect(kept).toEqual({ removedAt, removedBy: by });
    });
  });
});

describe("the log of dorm health statuses", () => {
  it("refuses to change, delete or empty a line", async () => {
    await inTestDatabase(async (db) => {
      const id = await addLogLine(db, "9985800004");

      const change = inOwnStep(db, (tx) =>
        tx
          .update(dormHealthStatusChanges)
          .set({ statusAfter: "recovered" })
          .where(eq(dormHealthStatusChanges.id, id)),
      );
      await expect(change).rejects.toThrow();
      const removal = inOwnStep(db, (tx) =>
        tx
          .delete(dormHealthStatusChanges)
          .where(eq(dormHealthStatusChanges.id, id)),
      );
      await expect(removal).rejects.toThrow();
      const emptying = inOwnStep(db, (tx) =>
        tx.execute(sql`truncate ${dormHealthStatusChanges}`),
      );
      await expect(emptying).rejects.toThrow();
    });
  });

  it("keeps a line of a removal, with the status before and none after", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, by } = await addNamed(db, "9985800007");
      await db.insert(dormHealthStatusChanges).values({
        studentId,
        statusBefore: "self_care",
        statusAfter: null,
        changedBy: by,
        changedAt: new Date(),
      });
      const none = inOwnStep(db, (tx) =>
        tx.insert(dormHealthStatusChanges).values({
          studentId,
          statusBefore: null,
          statusAfter: null,
          changedBy: by,
          changedAt: new Date(),
        }),
      );
      await expect(none).rejects.toThrow();
    });
  });

  it("refuses a line where nothing changes", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, by } = await addNamed(db, "9985800005");
      const line = inOwnStep(db, (tx) =>
        tx.insert(dormHealthStatusChanges).values({
          studentId,
          statusBefore: "clinic_isolation",
          statusAfter: "clinic_isolation",
          changedBy: by,
          changedAt: new Date(),
        }),
      );
      await expect(line).rejects.toThrow();
    });
  });
});
