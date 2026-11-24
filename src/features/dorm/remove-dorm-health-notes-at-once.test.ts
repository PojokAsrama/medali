// Sample NIMs of this file: 9985930000 to 9985930099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { healthNotes } from "@/db/schema";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { STARTING_LIMITS } from "@/health-notes/fitness-ids";
import { addTestNote } from "@/health-notes/test-health";
import { NOTES_ALREADY_REMOVED } from "./dorm-health-removal-words";
import { removeDormHealthNotes } from "./remove-dorm-health-notes";
import { addHealthActor } from "./test-health";

/*
 * Two removals at the same moment need two connections that both see the
 * saved rows. So this check has a database of its own, dropped at the
 * end.
 */
const own = withOwnTestDatabase("hapuscatatan");

const TODAY = "2026-10-16";

describe("the notes of one resident removed by two people at the same moment", () => {
  it("are removed once; the other is told they are already gone", async () => {
    const programId = await addTestProgram(own.db, "Prodi Uji Hapus Berdua");
    const studentId = await addTestStudent(own.db, programId, {
      nim: "9985930001",
      name: "Penghuni Uji Hapus Berdua",
      isSeedling: true,
    });
    const pengelola = await addHealthActor(own.db, "Pengelola Hapus Berdua", [
      "dorm_manager",
    ]);
    const bam = await addHealthActor(own.db, "BAM Hapus Berdua", [
      "bam_health",
    ]);
    await addTestNote(own.db, pengelola, {
      studentId,
      savedAt: new Date("2026-10-12T03:00:00Z"),
      category: "attention",
    });

    const both = await own.atOnce(
      (db) =>
        removeDormHealthNotes(db, pengelola, studentId, STARTING_LIMITS, TODAY),
      (db) => removeDormHealthNotes(db, bam, studentId, STARTING_LIMITS, TODAY),
    );

    expect(both.sooner).toMatchObject({ ok: true });
    expect(both.later).toEqual(NOTES_ALREADY_REMOVED);
    const kept = await own.db
      .select({ removedBy: healthNotes.removedBy })
      .from(healthNotes)
      .where(eq(healthNotes.studentId, studentId));
    expect(kept).toEqual([{ removedBy: pengelola.id }]);
  });
});
