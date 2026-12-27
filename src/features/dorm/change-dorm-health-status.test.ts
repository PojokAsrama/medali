// Sample NIMs of this file: 9985810000 to 9985810099.
import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormHealthStatusChanges, dormHealthStatuses } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { STARTING_LIMITS } from "@/health-notes/fitness-ids";
import { addTestNote } from "@/health-notes/test-health";
import { changeDormHealthStatus } from "./change-dorm-health-status";
import {
  NOT_A_DORM_HEALTH_STATUS,
  NOT_ALLOWED_TO_CHANGE_STATUS,
  NOT_IN_DORM_HEALTH_LIST,
} from "./dorm-health-status-words";
import { removeDormHealthNotes } from "./remove-dorm-health-notes";
import { addHealthActor, type HealthActor } from "./test-health";

const inTestDatabase = withTestDatabase();

const TODAY = "2026-10-16";

/**
 * With no academic period running, only Pembibitan students live in the
 * dorm here:
 * - Sari, Pembibitan, with a note "Perlu perhatian": listed;
 * - Tono, Pembibitan, with no note and no test: not listed;
 * - Umar, who lives in no dorm, with a note "Perlu tindak lanjut medis";
 * - Vina, Pembibitan, Non aktif, with a note "Perlu perhatian".
 */
async function addResidents(db: Database) {
  const programId = await addTestProgram(db, "Prodi Uji Status Asrama");
  const add = (nim: string, name: string, more = {}) =>
    addTestStudent(db, programId, { nim, name, ...more });
  const seedling = { isSeedling: true };
  const sari = await add("9985810001", "Sari Status", seedling);
  const tono = await add("9985810002", "Tono Status", seedling);
  const umar = await add("9985810003", "Umar Luar Asrama");
  const vina = await add("9985810004", "Vina Status", {
    ...seedling,
    status: "inactive",
  });
  const kepala = await addHealthActor(db, "Kepala Uji Status", [
    "head_of_unit",
  ]);
  const savedAt = new Date("2026-10-12T03:00:00Z");
  await addTestNote(db, kepala, {
    studentId: sari,
    savedAt,
    category: "attention",
  });
  await addTestNote(db, kepala, {
    studentId: umar,
    savedAt,
    category: "medical",
  });
  await addTestNote(db, kepala, {
    studentId: vina,
    savedAt,
    category: "attention",
  });
  return { sari, tono, umar, vina };
}

function actorWith(db: Database, roles: RoleId[]): Promise<HealthActor> {
  return addHealthActor(db, `Akun Uji Status ${roles.join(" ")}`, roles);
}

function change(
  db: Database,
  actor: HealthActor,
  studentId: string,
  status: string,
) {
  return changeDormHealthStatus(
    db,
    actor,
    studentId,
    status,
    STARTING_LIMITS,
    TODAY,
  );
}

async function statusOf(db: Database, studentId: string) {
  const [kept] = await db
    .select({
      status: dormHealthStatuses.status,
      changedBy: dormHealthStatuses.changedBy,
    })
    .from(dormHealthStatuses)
    .where(eq(dormHealthStatuses.studentId, studentId));
  return kept ?? null;
}

async function logOf(db: Database, studentId: string) {
  return db
    .select({
      before: dormHealthStatusChanges.statusBefore,
      after: dormHealthStatusChanges.statusAfter,
      changedBy: dormHealthStatusChanges.changedBy,
      changedAt: dormHealthStatusChanges.changedAt,
    })
    .from(dormHealthStatusChanges)
    .where(eq(dormHealthStatusChanges.studentId, studentId))
    .orderBy(asc(dormHealthStatusChanges.changedAt));
}

describe("changeDormHealthStatus", () => {
  it.each(["dorm_manager", "head_of_unit", "bam_health"] as const)(
    "lets %s set a listed resident's status, keeping who changed it and when",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { sari } = await addResidents(db);
        const actor = await actorWith(db, [role]);

        const answer = await change(db, actor, sari, "dorm_isolation");

        expect(answer).toEqual({
          ok: true,
          value: { name: "Sari Status", status: "dorm_isolation", room: null },
        });
        expect(await statusOf(db, sari)).toEqual({
          status: "dorm_isolation",
          changedBy: actor.id,
        });
        const log = await logOf(db, sari);
        expect(log).toEqual([
          {
            before: null,
            after: "dorm_isolation",
            changedBy: actor.id,
            changedAt: expect.any(Date),
          },
        ]);
      });
    },
  );

  it("logs each later change with the status before it, and nothing for the same status again", async () => {
    await inTestDatabase(async (db) => {
      const { sari } = await addResidents(db);
      const pengelola = await actorWith(db, ["dorm_manager"]);
      const bam = await actorWith(db, ["bam_health"]);

      await change(db, pengelola, sari, "hospital_inpatient");
      await change(db, bam, sari, "recovered");
      const again = await change(db, bam, sari, "recovered");

      expect(again).toMatchObject({ ok: true });
      expect(await statusOf(db, sari)).toEqual({
        status: "recovered",
        changedBy: bam.id,
      });
      const log = await logOf(db, sari);
      expect(
        log.map(({ before, after, changedBy }) => ({
          before,
          after,
          changedBy,
        })),
      ).toEqual([
        { before: null, after: "hospital_inpatient", changedBy: pengelola.id },
        { before: "hospital_inpatient", after: "recovered", changedBy: bam.id },
      ]);
    });
  });

  it("sets a status again after it was removed, as a resident's first", async () => {
    await inTestDatabase(async (db) => {
      const { sari } = await addResidents(db);
      const kepala = await actorWith(db, ["head_of_unit"]);
      const pengelola = await actorWith(db, ["dorm_manager"]);
      await change(db, kepala, sari, "self_care");
      await removeDormHealthNotes(db, pengelola, sari, STARTING_LIMITS, TODAY);
      await addTestNote(db, kepala, {
        studentId: sari,
        savedAt: new Date("2026-10-14T03:00:00Z"),
        category: "attention",
      });

      await change(db, kepala, sari, "self_care");

      const [kept] = await db
        .select({ removedAt: dormHealthStatuses.removedAt })
        .from(dormHealthStatuses)
        .where(eq(dormHealthStatuses.studentId, sari));
      expect(kept).toEqual({ removedAt: null });
      const log = await logOf(db, sari);
      expect(
        log.map(({ before, after, changedBy }) => ({
          before,
          after,
          changedBy,
        })),
      ).toEqual([
        { before: null, after: "self_care", changedBy: kepala.id },
        { before: "self_care", after: null, changedBy: pengelola.id },
        { before: null, after: "self_care", changedBy: kepala.id },
      ]);
    });
  });

  it.each([
    "bam_bphk",
    "mentor",
    "director",
    "head_of_program",
    "student",
  ] as const)("refuses %s, keeping nothing", async (role) => {
    await inTestDatabase(async (db) => {
      const { sari } = await addResidents(db);
      const actor = await actorWith(db, [role]);

      const answer = await change(db, actor, sari, "self_care");

      expect(answer).toEqual(NOT_ALLOWED_TO_CHANGE_STATUS);
      expect(await statusOf(db, sari)).toBeNull();
      expect(await logOf(db, sari)).toEqual([]);
    });
  });

  it.each(["", "healthy", "Sembuh", "recovered "])(
    "refuses the value %j, which is not one of the six",
    async (sent) => {
      await inTestDatabase(async (db) => {
        const { sari } = await addResidents(db);
        const actor = await actorWith(db, ["head_of_unit"]);

        const answer = await change(db, actor, sari, sent);

        expect(answer).toEqual(NOT_A_DORM_HEALTH_STATUS);
        expect(await statusOf(db, sari)).toBeNull();
      });
    },
  );

  it("refuses a student outside the list: not listed, not in the dorm, Non aktif, unknown, or not an id", async () => {
    await inTestDatabase(async (db) => {
      const { tono, umar, vina } = await addResidents(db);
      const actor = await actorWith(db, ["bam_health"]);

      for (const studentId of [
        tono,
        umar,
        vina,
        crypto.randomUUID(),
        "bukan-id",
      ]) {
        const answer = await change(db, actor, studentId, "self_care");
        expect(answer).toEqual(NOT_IN_DORM_HEALTH_LIST);
      }
      for (const studentId of [tono, umar, vina]) {
        expect(await statusOf(db, studentId)).toBeNull();
      }
    });
  });
});
