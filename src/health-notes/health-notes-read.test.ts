// Sample NIMs of this file: 9985900000 to 9985900099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { accounts, healthNotes, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { readNotes } from "./health-notes-read";
import { latestHealthNotes } from "./latest-health-notes";
import { addTestNote } from "./test-health";

const inTestDatabase = withTestDatabase();

/** A student with an older note and a newer one, the newer marked removed. */
async function addRemovedLatest(db: Database) {
  const [writer] = await db
    .insert(accounts)
    .values({ name: "Penulis Uji Catatan Dihapus" })
    .returning({ id: accounts.id });
  if (!writer) throw new Error("The account was not added.");
  const programId = await addTestProgram(db, "Prodi Uji Catatan Dihapus");
  const studentId = await addTestStudent(db, programId, {
    nim: "9985900001",
    name: "Mahasiswa Uji Catatan Dihapus",
  });
  const older = await addTestNote(db, writer, {
    studentId,
    savedAt: new Date("2026-10-01T03:00:00Z"),
    category: "attention",
  });
  const newer = await addTestNote(db, writer, {
    studentId,
    savedAt: new Date("2026-10-05T03:00:00Z"),
    category: "medical",
  });
  await db
    .update(healthNotes)
    .set({ removedAt: new Date(), removedBy: writer.id })
    .where(eq(healthNotes.id, newer));
  return { studentId, older };
}

describe("a removed health note", () => {
  it("is left out of the notes read", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, older } = await addRemovedLatest(db);

      const notes = await readNotes(db, eq(healthNotes.studentId, studentId));

      expect(notes.map((note) => note.id)).toEqual([older]);
    });
  });

  it("is never a student's latest note", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, older } = await addRemovedLatest(db);
      const latest = latestHealthNotes(db);

      const [found] = await db
        .select({ noteId: latest.noteId })
        .from(students)
        .leftJoin(latest, eq(latest.studentId, students.id))
        .where(eq(students.id, studentId));

      expect(found).toEqual({ noteId: older });
    });
  });
});
