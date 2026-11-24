// Sample NIMs of this file: 9985920000 to 9985920099.
import { asc, desc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  dormHealthStatusChanges,
  dormHealthStatuses,
  healthNotes,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { STARTING_LIMITS } from "@/health-notes/fitness-ids";
import { readNotes } from "@/health-notes/health-notes-read";
import { addTestNote } from "@/health-notes/test-health";
import { changeDormHealthStatus } from "./change-dorm-health-status";
import {
  NOT_ALLOWED_TO_REMOVE_NOTES,
  NOTES_ALREADY_REMOVED,
} from "./dorm-health-removal-words";
import { NOT_IN_DORM_HEALTH_LIST } from "./dorm-health-status-words";
import { readStatusesOf } from "./dorm-health-statuses";
import { removeDormHealthNotes } from "./remove-dorm-health-notes";
import { addHealthActor, type HealthActor } from "./test-health";

const inTestDatabase = withTestDatabase();

const TODAY = "2026-10-16";

/**
 * With no academic period running, only Pembibitan students live in the
 * dorm here:
 * - Sari, Pembibitan, with two notes, the later "Perlu perhatian", and a
 *   status: listed;
 * - Tono, Pembibitan, with no note and no test: not listed;
 * - Umar, who lives in no dorm, with a note "Perlu tindak lanjut medis".
 */
async function addResidents(db: Database) {
  const programId = await addTestProgram(db, "Prodi Uji Hapus Catatan");
  const add = (nim: string, name: string, more = {}) =>
    addTestStudent(db, programId, { nim, name, ...more });
  const seedling = { isSeedling: true };
  const sari = await add("9985920001", "Sari Hapus", seedling);
  const tono = await add("9985920002", "Tono Hapus", seedling);
  const umar = await add("9985920003", "Umar Luar Asrama Hapus");
  const kepala = await addHealthActor(db, "Kepala Uji Hapus", ["head_of_unit"]);
  await addTestNote(db, kepala, {
    studentId: sari,
    savedAt: new Date("2026-10-10T03:00:00Z"),
    category: "medical",
  });
  await addTestNote(db, kepala, {
    studentId: sari,
    savedAt: new Date("2026-10-12T03:00:00Z"),
    category: "attention",
  });
  await addTestNote(db, kepala, {
    studentId: umar,
    savedAt: new Date("2026-10-12T03:00:00Z"),
    category: "medical",
  });
  await changeDormHealthStatus(
    db,
    kepala,
    sari,
    "dorm_isolation",
    STARTING_LIMITS,
    TODAY,
  );
  return { sari, tono, umar };
}

function actorWith(db: Database, roles: RoleId[]): Promise<HealthActor> {
  return addHealthActor(db, `Akun Uji Hapus ${roles.join(" ")}`, roles);
}

function remove(db: Database, actor: HealthActor, studentId: string) {
  return removeDormHealthNotes(db, actor, studentId, STARTING_LIMITS, TODAY);
}

async function notesOf(db: Database, studentId: string) {
  return db
    .select({
      removedBy: healthNotes.removedBy,
      removedAt: healthNotes.removedAt,
    })
    .from(healthNotes)
    .where(eq(healthNotes.studentId, studentId))
    .orderBy(asc(healthNotes.savedAt));
}

async function statusOf(db: Database, studentId: string) {
  const [kept] = await db
    .select({
      status: dormHealthStatuses.status,
      removedBy: dormHealthStatuses.removedBy,
      removedAt: dormHealthStatuses.removedAt,
    })
    .from(dormHealthStatuses)
    .where(eq(dormHealthStatuses.studentId, studentId));
  return kept ?? null;
}

describe("removeDormHealthNotes", () => {
  it.each(["dorm_manager", "head_of_unit", "bam_health"] as const)(
    "lets %s remove all a listed resident's notes and status, kept and marked with who and when",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { sari } = await addResidents(db);
        const actor = await actorWith(db, [role]);

        const answer = await remove(db, actor, sari);

        expect(answer).toEqual({ ok: true, value: { name: "Sari Hapus" } });
        const marked = { removedBy: actor.id, removedAt: expect.any(Date) };
        expect(await notesOf(db, sari)).toEqual([marked, marked]);
        expect(await statusOf(db, sari)).toEqual({
          status: "dorm_isolation",
          ...marked,
        });
        expect(await readNotes(db, eq(healthNotes.studentId, sari))).toEqual(
          [],
        );
        expect(await readStatusesOf(db, [sari])).toEqual({});
        const [removal] = await db
          .select({
            before: dormHealthStatusChanges.statusBefore,
            after: dormHealthStatusChanges.statusAfter,
            changedBy: dormHealthStatusChanges.changedBy,
          })
          .from(dormHealthStatusChanges)
          .where(eq(dormHealthStatusChanges.studentId, sari))
          .orderBy(desc(dormHealthStatusChanges.changedAt))
          .limit(1);
        expect(removal).toEqual({
          before: "dorm_isolation",
          after: null,
          changedBy: actor.id,
        });
      });
    },
  );

  it("leaves the notes of every other student as they are", async () => {
    await inTestDatabase(async (db) => {
      const { sari, umar } = await addResidents(db);
      const kepala = await actorWith(db, ["head_of_unit"]);

      await remove(db, kepala, sari);

      expect(await notesOf(db, umar)).toEqual([
        { removedBy: null, removedAt: null },
      ]);
    });
  });

  it.each([
    "bam_bphk",
    "mentor",
    "director",
    "head_of_program",
    "student",
  ] as const)("refuses %s, marking nothing", async (role) => {
    await inTestDatabase(async (db) => {
      const { sari } = await addResidents(db);
      const actor = await actorWith(db, [role]);

      const answer = await remove(db, actor, sari);

      expect(answer).toEqual(NOT_ALLOWED_TO_REMOVE_NOTES);
      const live = { removedBy: null, removedAt: null };
      expect(await notesOf(db, sari)).toEqual([live, live]);
      expect(await statusOf(db, sari)).toMatchObject(live);
    });
  });

  it("refuses a student the list does not hold, marking nothing", async () => {
    await inTestDatabase(async (db) => {
      const { tono, umar } = await addResidents(db);
      const kepala = await actorWith(db, ["head_of_unit"]);

      expect(await remove(db, kepala, tono)).toEqual(NOT_IN_DORM_HEALTH_LIST);
      expect(await remove(db, kepala, umar)).toEqual(NOT_IN_DORM_HEALTH_LIST);
      expect(await remove(db, kepala, crypto.randomUUID())).toEqual(
        NOT_IN_DORM_HEALTH_LIST,
      );
      expect(await remove(db, kepala, "bukan-kunci")).toEqual(
        NOT_IN_DORM_HEALTH_LIST,
      );
      expect(await notesOf(db, umar)).toEqual([
        { removedBy: null, removedAt: null },
      ]);
    });
  });

  it("tells a second removal that the notes are already gone, keeping the first mark", async () => {
    await inTestDatabase(async (db) => {
      const { sari } = await addResidents(db);
      const pengelola = await actorWith(db, ["dorm_manager"]);
      const bam = await actorWith(db, ["bam_health"]);
      await remove(db, pengelola, sari);

      const again = await remove(db, bam, sari);

      expect(again).toEqual(NOTES_ALREADY_REMOVED);
      const [first] = await notesOf(db, sari);
      expect(first?.removedBy).toBe(pengelola.id);
      expect((await statusOf(db, sari))?.removedBy).toBe(pengelola.id);
    });
  });
});
