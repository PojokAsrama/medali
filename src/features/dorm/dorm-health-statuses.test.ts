// Sample NIMs of this file: 9985910000 to 9985910099.
import { and, eq, type SQL } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { dormHealthStatuses, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import {
  notRecoveredSql,
  readStatusesOf,
  statusFilterSql,
} from "./dorm-health-statuses";
import { addHealthActor } from "./test-health";

const inTestDatabase = withTestDatabase();

/** A resident whose status Sembuh is marked removed. */
async function addRemovedStatus(db: Database): Promise<string> {
  const kepala = await addHealthActor(db, "Kepala Uji Status Dihapus", [
    "head_of_unit",
  ]);
  const programId = await addTestProgram(db, "Prodi Uji Status Dihapus");
  const studentId = await addTestStudent(db, programId, {
    nim: "9985910001",
    name: "Penghuni Uji Status Dihapus",
    isSeedling: true,
  });
  await db.insert(dormHealthStatuses).values({
    studentId,
    status: "recovered",
    changedBy: kepala.id,
    changedAt: new Date(),
    removedBy: kepala.id,
    removedAt: new Date(),
  });
  return studentId;
}

async function lets(db: Database, studentId: string, filter: SQL | undefined) {
  const found = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.id, studentId), filter));
  return found.length === 1;
}

describe("a removed dorm health status", () => {
  it("is read as none", async () => {
    await inTestDatabase(async (db) => {
      const studentId = await addRemovedStatus(db);

      expect(await readStatusesOf(db, [studentId])).toEqual({});
      expect(await lets(db, studentId, statusFilterSql("none"))).toBe(true);
      expect(await lets(db, studentId, statusFilterSql("recovered"))).toBe(
        false,
      );
      expect(await lets(db, studentId, notRecoveredSql())).toBe(true);
    });
  });
});
