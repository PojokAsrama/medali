// Sample NIMs of this file: 9987750000 to 9987750099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  dormCareRooms,
  dormHealthStatusChanges,
  dormHealthStatuses,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { STARTING_LIMITS } from "@/health-notes/fitness-ids";
import { addTestNote } from "@/health-notes/test-health";
import { readRoomsNow } from "./care-occupants";
import { CARE_ROOM_NAME_MAX, type CareRoom } from "./care-room-ids";
import {
  NOT_ALLOWED_TO_KEEP_ROOMS,
  ROOM_GONE,
  ROOM_KIND_REFUSED,
  ROOM_NAME_REFUSED,
  ROOM_NAME_TAKEN,
  ROOM_NOT_CHOSEN,
  ROOM_OCCUPIED,
} from "./care-room-words";
import { readCareRooms, readRoomsOf } from "./care-rooms";
import { changeDormHealthStatus } from "./change-dorm-health-status";
import { addCareRoom, removeCareRoom } from "./keep-care-rooms";
import { removeDormHealthNotes } from "./remove-dorm-health-notes";
import {
  addHealthActor,
  addHealthGroup,
  type HealthActor,
} from "./test-health";

const inTestDatabase = withTestDatabase();

const TODAY = "2026-10-16";

function actorWith(db: Database, roles: RoleId[]): Promise<HealthActor> {
  return addHealthActor(db, `Akun Uji Ruang ${roles.join(" ")}`, roles);
}

async function addRoom(
  db: Database,
  actor: HealthActor,
  name: string,
  kind = "isolation",
): Promise<CareRoom> {
  const added = await addCareRoom(db, actor, { name, kind });
  if (!added.ok) throw new Error(added.error);
  return added.value;
}

function put(
  db: Database,
  actor: HealthActor,
  studentId: string,
  status: string,
  roomId: string | null = null,
) {
  return changeDormHealthStatus(
    db,
    actor,
    studentId,
    status,
    STARTING_LIMITS,
    TODAY,
    roomId,
  );
}

/** Two residents on the list, and Kepala Unit. */
async function setUp(db: Database) {
  const programId = await addTestProgram(db, "Prodi Uji Ruang Rawat");
  const kepala = await actorWith(db, ["head_of_unit"]);
  const add = async (nim: string, name: string) => {
    const studentId = await addTestStudent(db, programId, {
      nim,
      name,
      isSeedling: true,
    });
    await addTestNote(db, kepala, {
      studentId,
      savedAt: new Date("2026-10-12T03:00:00Z"),
      category: "attention",
    });
    return studentId;
  };
  const ani = await add("9987750001", "Ani Ruang Uji");
  const bea = await add("9987750002", "Bea Ruang Uji");
  return { programId, kepala, ani, bea };
}

describe("the list of care rooms", () => {
  it.each(["head_of_unit", "dorm_manager"] as const)(
    "lets %s add a room and remove it, keeping who and when",
    async (role) => {
      await inTestDatabase(async (db) => {
        const actor = await actorWith(db, [role]);

        const room = await addRoom(db, actor, "  Ruang   Uji A ", "accessible");
        expect(room).toMatchObject({ name: "Ruang Uji A", kind: "accessible" });
        expect(await readCareRooms(db)).toContainEqual(room);

        const removed = await removeCareRoom(db, actor, room.id, TODAY);
        expect(removed).toEqual({ ok: true, value: room });
        expect(await readCareRooms(db)).not.toContainEqual(room);
        const [kept] = await db
          .select()
          .from(dormCareRooms)
          .where(eq(dormCareRooms.id, room.id));
        expect(kept).toMatchObject({
          addedBy: actor.id,
          removedBy: actor.id,
          removedAt: expect.any(Date),
        });
        expect(await removeCareRoom(db, actor, room.id, TODAY)).toEqual(
          ROOM_GONE,
        );
      });
    },
  );

  it.each([
    "bam_health",
    "bam_bphk",
    "bam_kabid_sisfo",
    "mentor",
    "director",
    "head_of_program",
    "student",
  ] as const)("refuses %s, keeping nothing", async (role) => {
    await inTestDatabase(async (db) => {
      const kepala = await actorWith(db, ["head_of_unit"]);
      const actor = await actorWith(db, [role]);
      const room = await addRoom(db, kepala, "Ruang Uji Tetap");

      expect(
        await addCareRoom(db, actor, {
          name: "Ruang Uji X",
          kind: "isolation",
        }),
      ).toEqual(NOT_ALLOWED_TO_KEEP_ROOMS);
      expect(await removeCareRoom(db, actor, room.id, TODAY)).toEqual(
        NOT_ALLOWED_TO_KEEP_ROOMS,
      );
      expect(await readCareRooms(db)).toEqual([room]);
    });
  });

  it("refuses a name that is empty, too long or in use, and an unknown kind", async () => {
    await inTestDatabase(async (db) => {
      const kepala = await actorWith(db, ["head_of_unit"]);
      const room = await addRoom(db, kepala, "Ruang Uji Sama");
      const add = (name: string, kind = "isolation") =>
        addCareRoom(db, kepala, { name, kind });

      expect(await add(" \0 ")).toEqual(ROOM_NAME_REFUSED);
      expect(await add("a".repeat(CARE_ROOM_NAME_MAX + 1))).toEqual(
        ROOM_NAME_REFUSED,
      );
      expect(await add("Ruang Uji Lain", "vip")).toEqual(ROOM_KIND_REFUSED);
      expect(await add("ruang uji sama", "accessible")).toEqual(
        ROOM_NAME_TAKEN,
      );

      await removeCareRoom(db, kepala, room.id, TODAY);
      expect(await add("ruang uji sama")).toMatchObject({ ok: true });
    });
  });

  it("refuses to remove a room someone is in, until they leave it or the dorm", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, ani, bea } = await setUp(db);
      const first = await addRoom(db, kepala, "Ruang Uji 1");
      const second = await addRoom(db, kepala, "Ruang Uji 2");
      await put(db, kepala, ani, "dorm_isolation", first.id);
      await put(db, kepala, bea, "dorm_isolation", second.id);

      const remove = (room: CareRoom) =>
        removeCareRoom(db, kepala, room.id, TODAY);
      expect(await remove(first)).toEqual(ROOM_OCCUPIED);
      await put(db, kepala, ani, "recovered");
      expect(await remove(first)).toMatchObject({ ok: true });

      expect(await remove(second)).toEqual(ROOM_OCCUPIED);
      await db
        .update(students)
        .set({ status: "inactive" })
        .where(eq(students.id, bea));
      expect(await remove(second)).toMatchObject({ ok: true });
    });
  });
});

describe("the room chosen with Status", () => {
  it("is needed with Isolasi Asrama once there are rooms, and must be on the list", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, ani } = await setUp(db);
      expect(await put(db, kepala, ani, "dorm_isolation")).toMatchObject({
        ok: true,
        value: { room: null },
      });
      const room = await addRoom(db, kepala, "Ruang Uji 1");
      const gone = await addRoom(db, kepala, "Ruang Uji 2");
      await removeCareRoom(db, kepala, gone.id, TODAY);

      const isolate = (roomId: string | null) =>
        put(db, kepala, ani, "dorm_isolation", roomId);
      expect(await isolate(null)).toEqual(ROOM_NOT_CHOSEN);
      expect(await isolate(gone.id)).toEqual(ROOM_GONE);
      expect(await isolate(crypto.randomUUID())).toEqual(ROOM_GONE);
      expect(await isolate("bukan-id")).toEqual(ROOM_GONE);
      expect(await put(db, kepala, ani, "self_care", room.id)).toEqual(
        ROOM_GONE,
      );
      expect(await readRoomsOf(db, [ani])).toEqual({});

      expect(await isolate(room.id)).toMatchObject({
        ok: true,
        value: { status: "dorm_isolation", room },
      });
      expect(await readRoomsOf(db, [ani])).toEqual({ [ani]: room });
    });
  });

  it("logs a move between rooms and keeps who set the status and when", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, ani } = await setUp(db);
      const pengelola = await actorWith(db, ["dorm_manager"]);
      const first = await addRoom(db, kepala, "Ruang Uji 1");
      const second = await addRoom(db, kepala, "Ruang Uji 2", "accessible");
      const readStatus = async () => {
        const [status] = await db
          .select()
          .from(dormHealthStatuses)
          .where(eq(dormHealthStatuses.studentId, ani));
        return status;
      };
      await put(db, kepala, ani, "dorm_isolation", first.id);
      const before = await readStatus();

      await put(db, pengelola, ani, "dorm_isolation", second.id);
      await put(db, pengelola, ani, "dorm_isolation", second.id);

      expect(await readStatus()).toEqual({ ...before, roomId: second.id });
      await removeDormHealthNotes(db, kepala, ani, STARTING_LIMITS, TODAY);
      const log = await db
        .select({
          before: dormHealthStatusChanges.roomBefore,
          after: dormHealthStatusChanges.roomAfter,
          by: dormHealthStatusChanges.changedBy,
        })
        .from(dormHealthStatusChanges)
        .where(eq(dormHealthStatusChanges.studentId, ani))
        .orderBy(dormHealthStatusChanges.changedAt);
      expect(log).toEqual([
        { before: null, after: first.id, by: kepala.id },
        { before: first.id, after: second.id, by: pengelola.id },
        { before: second.id, after: null, by: kepala.id },
      ]);
    });
  });
});

describe("Sedang ditempati", () => {
  it("shows each room with everyone in it, and Isolasi Asrama without a room last", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, ani, bea } = await setUp(db);
      const read = async () => {
        const now = await readRoomsNow(db, kepala, TODAY);
        return now?.map(({ room, occupants, hasOthers }) => [
          room?.name ?? null,
          occupants.map((each) => each.name),
          hasOthers,
        ]);
      };
      await put(db, kepala, bea, "dorm_isolation");
      expect(await read()).toEqual([[null, ["Bea Ruang Uji"], false]]);

      const first = await addRoom(db, kepala, "Ruang Uji 1");
      const second = await addRoom(db, kepala, "Ruang Uji 2", "accessible");
      await put(db, kepala, ani, "dorm_isolation", second.id);
      expect(await read()).toEqual([
        ["Ruang Uji 1", [], false],
        ["Ruang Uji 2", ["Ani Ruang Uji"], false],
        [null, ["Bea Ruang Uji"], false],
      ]);

      await put(db, kepala, bea, "dorm_isolation", second.id);
      expect(await read()).toEqual([
        ["Ruang Uji 1", [], false],
        ["Ruang Uji 2", ["Ani Ruang Uji", "Bea Ruang Uji"], false],
      ]);

      await put(db, kepala, ani, "recovered");
      await put(db, kepala, bea, "dorm_isolation", first.id);
      expect(await read()).toEqual([
        ["Ruang Uji 1", ["Bea Ruang Uji"], false],
        ["Ruang Uji 2", [], false],
      ]);
    });
  });

  it("tells a Pengasuh the names of their own mentees, and of others only that the room is taken", async () => {
    await inTestDatabase(async (db) => {
      const { programId, kepala, ani, bea } = await setUp(db);
      const mentor = await actorWith(db, ["mentor"]);
      await addHealthGroup(db, programId, [ani], mentor.id);
      await put(db, kepala, bea, "dorm_isolation");
      expect(await readRoomsNow(db, mentor, TODAY)).toEqual([]);

      const first = await addRoom(db, kepala, "Ruang Uji 1");
      const second = await addRoom(db, kepala, "Ruang Uji 2");
      await put(db, kepala, ani, "dorm_isolation", first.id);
      await put(db, kepala, bea, "dorm_isolation", second.id);
      const now = await readRoomsNow(db, mentor, TODAY);

      expect(now).toEqual([
        {
          room: first,
          occupants: [
            {
              studentId: ani,
              name: "Ani Ruang Uji",
              nim: "9987750001",
              since: expect.any(Date),
            },
          ],
          hasOthers: false,
        },
        { room: second, occupants: [], hasOthers: true },
      ]);
      expect(JSON.stringify(now)).not.toContain(bea);
    });
  });

  it.each([
    "bam_bphk",
    "bam_kabid_sisfo",
    "dorm_manager",
    "bam_health",
  ] as const)("is read by %s, by name", async (role) => {
    await inTestDatabase(async (db) => {
      const { kepala, ani } = await setUp(db);
      const room = await addRoom(db, kepala, "Ruang Uji 1");
      await put(db, kepala, ani, "dorm_isolation", room.id);

      const now = await readRoomsNow(db, await actorWith(db, [role]), TODAY);

      expect(now?.[0]?.occupants[0]?.name).toBe("Ani Ruang Uji");
    });
  });

  it.each([
    "director",
    "head_of_program",
    "student",
    "counsellor",
    "assessor",
  ] as const)("is not read by %s", async (role) => {
    await inTestDatabase(async (db) => {
      const actor = await actorWith(db, [role]);
      expect(await readRoomsNow(db, actor, TODAY)).toBeNull();
    });
  });
});
