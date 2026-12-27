// Sample NIMs of this file: 9985820000 to 9985820099.
import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { dormHealthStatusChanges, dormHealthStatuses } from "@/db/schema";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { STARTING_LIMITS } from "@/health-notes/fitness-ids";
import { addTestNote } from "@/health-notes/test-health";
import type { Parsed } from "@/parsed";
import { ROOM_OCCUPIED } from "./care-room-words";
import { changeDormHealthStatus } from "./change-dorm-health-status";
import { addCareRoom, removeCareRoom } from "./keep-care-rooms";
import { addHealthActor } from "./test-health";

/*
 * Two changes at the same moment need two connections that both see the
 * saved rows. So these checks have a database of their own, dropped at
 * the end; statuses are never deleted, so each check adds its own
 * resident.
 */
const own = withOwnTestDatabase("statusasrama");

const TODAY = "2026-10-16";

/** A Pembibitan student with a note "Perlu perhatian", whom the list holds. */
async function addListedResident(nim: string): Promise<string> {
  const programId = await addTestProgram(own.db, `Prodi Uji Status ${nim}`);
  const studentId = await addTestStudent(own.db, programId, {
    nim,
    name: `Penghuni Uji Status ${nim}`,
    isSeedling: true,
  });
  const kepala = await addHealthActor(own.db, `Kepala Status ${nim}`, [
    "head_of_unit",
  ]);
  await addTestNote(own.db, kepala, {
    studentId,
    savedAt: new Date("2026-10-12T03:00:00Z"),
    category: "attention",
  });
  return studentId;
}

describe("a status changed by two people for one resident at the same moment", () => {
  it("keeps one status, the later one, and logs both changes in order", async () => {
    const studentId = await addListedResident("9985820001");
    const pengelola = await addHealthActor(own.db, "Pengelola Status Berdua", [
      "dorm_manager",
    ]);
    const bam = await addHealthActor(own.db, "BAM Status Berdua", [
      "bam_health",
    ]);

    const both = await own.atOnce(
      (db) =>
        changeDormHealthStatus(
          db,
          pengelola,
          studentId,
          "dorm_isolation",
          STARTING_LIMITS,
          TODAY,
        ),
      (db) =>
        changeDormHealthStatus(
          db,
          bam,
          studentId,
          "hospital_inpatient",
          STARTING_LIMITS,
          TODAY,
        ),
    );

    expect(both.sooner).toMatchObject({ ok: true });
    expect(both.later).toMatchObject({ ok: true });
    const kept = await own.db
      .select({ status: dormHealthStatuses.status })
      .from(dormHealthStatuses)
      .where(eq(dormHealthStatuses.studentId, studentId));
    expect(kept).toEqual([{ status: "hospital_inpatient" }]);
    const lines = await own.db
      .select({
        before: dormHealthStatusChanges.statusBefore,
        after: dormHealthStatusChanges.statusAfter,
      })
      .from(dormHealthStatusChanges)
      .where(eq(dormHealthStatusChanges.studentId, studentId))
      .orderBy(asc(dormHealthStatusChanges.changedAt));
    expect(lines).toEqual([
      { before: null, after: "dorm_isolation" },
      { before: "dorm_isolation", after: "hospital_inpatient" },
    ]);
  });
});

describe("a room given to a resident at the moment it is removed", () => {
  it("is not removed, as the resident is in it by then", async () => {
    const studentId = await addListedResident("9985820002");
    const kepala = await addHealthActor(own.db, "Kepala Ruang Berdua", [
      "head_of_unit",
    ]);
    const room = await addCareRoom(own.db, kepala, {
      name: "Ruang Uji Berdua",
      kind: "isolation",
    });
    if (!room.ok) throw new Error(room.error);
    const { id } = room.value;

    const both = await own.atOnce<Parsed<unknown>>(
      (db) =>
        changeDormHealthStatus(
          db,
          kepala,
          studentId,
          "dorm_isolation",
          STARTING_LIMITS,
          TODAY,
          id,
        ),
      (db) => removeCareRoom(db, kepala, id, TODAY),
    );

    expect(both.sooner).toMatchObject({ ok: true });
    expect(both.later).toEqual(ROOM_OCCUPIED);
  });
});
