import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormCleaningDuties, dormCleaningPlaces, dormRooms } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
  placeTestResident,
} from "@/dorms/test-records";
import { joinCleaningPlaces } from "./cleaning-place-join";
import { readCleaningPlaces } from "./cleaning-place-list";
import {
  addCleaningPlace,
  changeCleaningPlace,
  removeCleaningPlace,
  restoreCleaningPlace,
} from "./cleaning-places";
import { readPlaceDutiesOn } from "./cleaning-schedule";
import { addTestActor, type TestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

/*
 * The place names, room numbers and NIMs here are used by no other file of
 * checks: two checks that add the same one wait for each other. No
 * academic period runs, so only Pembibitan and Internasional students live
 * in a dorm, in Wismantara.
 */
const DORM = "wismantara_putri" as const;
const NAME = "Taman Uji Tempat";
const TODAY = "2026-10-12";
const TOMORROW = "2026-10-13";
/** A Senin. */
const MONDAY = "2026-10-05";
const NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak mengelola pembersihan asrama.",
};
const TAKEN = {
  ok: false,
  error: "Tempat dengan nama ini sudah ada di asrama ini.",
};
const NOT_FOUND = {
  ok: false,
  error: "Tempat tidak ditemukan. Muat ulang halaman.",
};
const NO_PLACE = "00000000-0000-4000-8000-000000000000";
const READ_ONLY: RoleId[] = [
  "head_of_unit",
  "director",
  "head_of_program",
  "student",
  "bam_compliance",
  "mentor",
];

/** The four roles that set the places and their weekly order. */
const MANAGERS: RoleId[] = [
  "dorm_manager",
  "bam_bphk",
  "bam_household",
  "bam_kabid_sisfo",
];

function manager(db: Database): Promise<TestActor> {
  return addTestActor(db, "Pengelola Uji Tempat", ["dorm_manager"]);
}

interface TestRooms {
  /** Two rooms of floor 2 and one of floor 3, each with one student. */
  one: string;
  two: string;
  upstairs: string;
  /** A room of floor 2 nobody lives in. */
  empty: string;
  /** A room with a student in Wismantara Putra. */
  elsewhere: string;
}

async function addRooms(db: Database): Promise<TestRooms> {
  const program = await addTestProgram(db, "Prodi Uji Tempat");
  const addLivedIn = async (
    number: string,
    floor: number,
    nim: string,
    sex: "female" | "male" = "female",
  ) => {
    const dorm = sex === "female" ? DORM : "wismantara_putra";
    const roomId = await addTestRoom(db, { dorm, number, floor });
    const name = `Penghuni Uji ${nim}`;
    const student = { nim, name, sex, isSeedling: true };
    const studentId = await addTestStudent(db, program, student);
    await placeTestResident(db, roomId, studentId);
    return roomId;
  };
  return {
    one: await addLivedIn("UT201", 2, "9982400001"),
    two: await addLivedIn("UT202", 2, "9982400002"),
    upstairs: await addLivedIn("UT301", 3, "9982400003"),
    elsewhere: await addLivedIn("UT201", 2, "9982400004", "male"),
    empty: await addTestRoom(db, { dorm: DORM, number: "UT203", floor: 2 }),
  };
}

/** What "Tambah tempat" sends for a place that starts at a room. */
function sentAt(roomId: string, name = NAME) {
  return { name, dorm: DORM as string, roomId, startsOn: MONDAY };
}

async function added(db: Database, roomId: string, name = NAME) {
  const actor = { roles: ["bam_household"] as RoleId[] };
  const saved = await addCleaningPlace(db, actor, sentAt(roomId, name), TODAY);
  if (!saved.ok) throw new Error(saved.error);
  const [place] = await db
    .select({ id: dormCleaningPlaces.id })
    .from(dormCleaningPlaces)
    .where(eq(dormCleaningPlaces.name, saved.value));
  if (!place) throw new Error("The place was not found.");
  return place.id;
}

async function namesIn(db: Database): Promise<string[]> {
  const places = await readCleaningPlaces(db, [DORM]);
  return places.map((place) => place.name);
}

async function startOf(db: Database, placeId: string) {
  const places = await readCleaningPlaces(db, [DORM]);
  return places.find((place) => place.id === placeId)?.start;
}

describe("addCleaningPlace", () => {
  it.each(MANAGERS)(
    "lets %s add a place with its floor, its week-1 room and the Senin it starts",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { one } = await addRooms(db);
        const saved = await addCleaningPlace(
          db,
          { roles: [role] },
          sentAt(one, `  ${NAME} `),
          TODAY,
        );
        expect(saved).toEqual({ ok: true, value: NAME });
        const [place] = await readCleaningPlaces(db, [DORM]);
        expect(place).toMatchObject({
          name: NAME,
          start: {
            floor: 2,
            firstRoomId: one,
            firstRoomNumber: "UT201",
            startsOn: MONDAY,
          },
        });
      });
    },
  );

  it("refuses a name used in the dorm, whatever its capitals", async () => {
    await inTestDatabase(async (db) => {
      const { one, two } = await addRooms(db);
      await added(db, one);
      const again = await addCleaningPlace(
        db,
        { roles: ["bam_bphk"] },
        sentAt(two, NAME.toUpperCase()),
        TODAY,
      );
      expect(again).toEqual(TAKEN);
      expect(await namesIn(db)).toEqual([NAME]);
    });
  });

  it("takes the name of a place in another dorm", async () => {
    await inTestDatabase(async (db) => {
      const { one, elsewhere } = await addRooms(db);
      await added(db, one);
      const there = { ...sentAt(elsewhere), dorm: "wismantara_putra" };
      expect(
        (await addCleaningPlace(db, { roles: ["dorm_manager"] }, there, TODAY))
          .ok,
      ).toBe(true);
    });
  });

  it("refuses a short name, a dorm that is not one, a room missing, empty or of another dorm, and a day that is no Senin", async () => {
    await inTestDatabase(async (db) => {
      const { one, empty, elsewhere } = await addRooms(db);
      const actor = { roles: ["dorm_manager"] as RoleId[] };
      const sent = sentAt(one);
      const errorOf = async (changed: Partial<typeof sent>) => {
        const all = { ...sent, ...changed };
        const saved = await addCleaningPlace(db, actor, all, TODAY);
        return saved.ok ? null : saved.error;
      };
      expect(await errorOf({ name: "Ab" })).toBe(
        "Nama tempat minimal 3 huruf.",
      );
      expect(await errorOf({ dorm: "lain" })).toBe("Pilih asrama.");
      expect(await errorOf({ roomId: "" })).toBe(
        "Pilih lantai dan kamar minggu ke-1.",
      );
      expect(await errorOf({ roomId: empty })).toBe(
        "Kamar ini tidak berpenghuni. Muat ulang halaman.",
      );
      expect(await errorOf({ roomId: elsewhere })).toBe(
        "Tempat atau kamar tidak ditemukan. Muat ulang halaman.",
      );
      for (const startsOn of ["", TOMORROW, "2026-02-30"]) {
        expect(await errorOf({ startsOn })).toBe(
          "Minggu ke-1 harus mulai hari Senin.",
        );
      }
      expect(await namesIn(db)).toEqual([]);
    });
  });

  it.each(READ_ONLY)("refuses %s, and adds nothing", async (role) => {
    await inTestDatabase(async (db) => {
      const { one } = await addRooms(db);
      const saved = await addCleaningPlace(
        db,
        { roles: [role] },
        sentAt(one),
        TODAY,
      );
      expect(saved).toEqual(NOT_ALLOWED);
      expect(await namesIn(db)).toEqual([]);
    });
  });
});

describe("changeCleaningPlace", () => {
  const actor = { roles: ["bam_kabid_sisfo"] as RoleId[] };
  const start = (roomId: string) => ({ roomId, startsOn: MONDAY });

  it("gives a place a new name, another floor and room, and another Senin", async () => {
    await inTestDatabase(async (db) => {
      const { one, upstairs } = await addRooms(db);
      const placeId = await added(db, one);
      const changed = await changeCleaningPlace(
        db,
        actor,
        { placeId, name: "Taman Uji Baru", roomId: upstairs, startsOn: TODAY },
        TODAY,
      );
      expect(changed).toEqual({ ok: true, value: "Taman Uji Baru" });
      expect(await startOf(db, placeId)).toMatchObject({
        floor: 3,
        firstRoomNumber: "UT301",
        startsOn: TODAY,
      });
    });
  });

  it("gives a place from before its floor and room", async () => {
    await inTestDatabase(async (db) => {
      const { one } = await addRooms(db);
      const [before] = await db
        .insert(dormCleaningPlaces)
        .values({ dorm: DORM, name: NAME })
        .returning();
      const placeId = before?.id ?? "";
      expect(await startOf(db, placeId)).toBeNull();
      const sent = { placeId, name: NAME, ...start(one) };
      expect((await changeCleaningPlace(db, actor, sent, TODAY)).ok).toBe(true);
      expect((await startOf(db, placeId))?.floor).toBe(2);
    });
  });

  it("keeps the week-1 room nobody lives in any more, and refuses another such room", async () => {
    await inTestDatabase(async (db) => {
      const { one, empty } = await addRooms(db);
      const placeId = await added(db, one);
      await db
        .update(dormCleaningPlaces)
        .set({ firstRoomId: empty })
        .where(eq(dormCleaningPlaces.id, placeId));
      const other = await addTestRoom(db, {
        dorm: DORM,
        number: "UT204",
        floor: 2,
      });
      const sent = { placeId, name: "Taman Uji Baru", ...start(empty) };
      expect((await changeCleaningPlace(db, actor, sent, TODAY)).ok).toBe(true);
      expect(
        (
          await changeCleaningPlace(
            db,
            actor,
            { ...sent, roomId: other },
            TODAY,
          )
        ).ok,
      ).toBe(false);
    });
  });

  it("refuses the name of another place of the dorm, and keeps the old one", async () => {
    await inTestDatabase(async (db) => {
      const { one, two } = await addRooms(db);
      await added(db, one);
      const placeId = await added(db, two, "Taman Uji Lain");
      const changed = await changeCleaningPlace(
        db,
        actor,
        { placeId, name: ` ${NAME.toLowerCase()} `, ...start(two) },
        TODAY,
      );
      expect(changed).toEqual(TAKEN);
      expect(await namesIn(db)).toEqual(["Taman Uji Lain", NAME]);
    });
  });

  it("refuses a place that is removed or not found", async () => {
    await inTestDatabase(async (db) => {
      const { one } = await addRooms(db);
      const remover = await manager(db);
      const placeId = await added(db, one);
      await removeCleaningPlace(db, remover, placeId, TODAY);
      const sent = { name: "Taman Uji Baru", ...start(one) };
      for (const gone of [placeId, NO_PLACE, "x"]) {
        expect(
          await changeCleaningPlace(
            db,
            actor,
            { ...sent, placeId: gone },
            TODAY,
          ),
        ).toEqual(NOT_FOUND);
      }
    });
  });

  it.each(READ_ONLY)("refuses %s, and keeps the place", async (role) => {
    await inTestDatabase(async (db) => {
      const { one, two } = await addRooms(db);
      const placeId = await added(db, one);
      const changed = await changeCleaningPlace(
        db,
        { roles: [role] },
        { placeId, name: "Taman Uji Baru", ...start(two) },
        TODAY,
      );
      expect(changed).toEqual(NOT_ALLOWED);
      expect(await namesIn(db)).toEqual([NAME]);
      expect((await startOf(db, placeId))?.firstRoomId).toBe(one);
    });
  });
});

describe("the week-1 room of a place", () => {
  it("is forgotten once the room is removed, while the place keeps its floor", async () => {
    await inTestDatabase(async (db) => {
      const { one, empty } = await addRooms(db);
      const placeId = await added(db, one);
      await db
        .update(dormCleaningPlaces)
        .set({ firstRoomId: empty })
        .where(eq(dormCleaningPlaces.id, placeId));

      await db.delete(dormRooms).where(eq(dormRooms.id, empty));

      expect(await startOf(db, placeId)).toEqual({
        floor: 2,
        firstRoomId: null,
        firstRoomNumber: null,
        startsOn: MONDAY,
      });
    });
  });
});

describe("joinCleaningPlaces", () => {
  const OTHER = "Taman Uji Lain";
  const JOINED = `${NAME} & ${OTHER}`;

  it("makes one place of two from tomorrow on, at the start of the first, and keeps the duties of today", async () => {
    await inTestDatabase(async (db) => {
      const { one, two } = await addRooms(db);
      const actor = await manager(db);
      const placeId = await added(db, one);
      const otherId = await added(db, two, OTHER);
      const duty = { dorm: DORM, roomNumber: "UT202", createdBy: actor.id };
      await db.insert(dormCleaningDuties).values([
        { ...duty, placeId: otherId, roomId: two, day: TODAY },
        { ...duty, placeId: otherId, roomId: two, day: TOMORROW },
      ]);

      const joined = await joinCleaningPlaces(
        db,
        actor,
        { placeId, otherId, name: JOINED },
        TODAY,
      );

      expect(joined).toEqual({ ok: true, value: JOINED });
      const [place, ...rest] = await readCleaningPlaces(db, [DORM]);
      expect(rest).toEqual([]);
      expect(place).toMatchObject({
        name: JOINED,
        start: { floor: 2, firstRoomId: one, startsOn: MONDAY },
      });
      expect(await readPlaceDutiesOn(db, [DORM], TODAY)).toHaveLength(1);
      expect(await readPlaceDutiesOn(db, [DORM], TOMORROW)).toHaveLength(0);
    });
  });

  it("takes the name of one of the two, and refuses that of a third, with both kept", async () => {
    await inTestDatabase(async (db) => {
      const { one, two, upstairs } = await addRooms(db);
      const actor = await manager(db);
      const placeId = await added(db, one);
      const otherId = await added(db, two, OTHER);
      await added(db, upstairs, "Taman Uji Ketiga");
      const sent = { placeId, otherId };

      const third = { ...sent, name: "taman uji ketiga" };
      expect(await joinCleaningPlaces(db, actor, third, TODAY)).toEqual(TAKEN);
      expect(await namesIn(db)).toHaveLength(3);

      const own = { ...sent, name: OTHER };
      expect((await joinCleaningPlaces(db, actor, own, TODAY)).ok).toBe(true);
      expect(await namesIn(db)).toEqual(["Taman Uji Ketiga", OTHER]);
    });
  });

  it("refuses a place with itself, of another floor, or removed", async () => {
    await inTestDatabase(async (db) => {
      const { one, two, upstairs } = await addRooms(db);
      const actor = await manager(db);
      const placeId = await added(db, one);
      const above = await added(db, upstairs, OTHER);
      const gone = await added(db, two, "Taman Uji Ketiga");
      await removeCleaningPlace(db, actor, gone, TODAY);
      const errorOf = async (otherId: string) => {
        const sent = { placeId, otherId, name: JOINED };
        const joined = await joinCleaningPlaces(db, actor, sent, TODAY);
        return joined.ok ? null : joined.error;
      };

      for (const none of ["", placeId]) {
        expect(await errorOf(none)).toBe("Pilih tempat lain yang digabungkan.");
      }
      expect(await errorOf(above)).toBe(
        "Hanya dua tempat di lantai yang sama yang dapat digabungkan.",
      );
      for (const missing of [gone, NO_PLACE, "x"]) {
        expect(await errorOf(missing)).toBe(NOT_FOUND.error);
      }
      expect(await namesIn(db)).toHaveLength(2);
    });
  });

  it.each(READ_ONLY)("refuses %s, and joins nothing", async (role) => {
    await inTestDatabase(async (db) => {
      const { one, two } = await addRooms(db);
      const reader = await addTestActor(db, "Pembaca Uji Tempat", [role]);
      const placeId = await added(db, one);
      const otherId = await added(db, two, OTHER);
      const sent = { placeId, otherId, name: JOINED };

      expect(await joinCleaningPlaces(db, reader, sent, TODAY)).toEqual(
        NOT_ALLOWED,
      );
      expect(await namesIn(db)).toHaveLength(2);
    });
  });
});

describe("removeCleaningPlace and restoreCleaningPlace", () => {
  it("takes a place off the list with a mark of who, when and from which day, and Urungkan brings it back", async () => {
    await inTestDatabase(async (db) => {
      const { one } = await addRooms(db);
      const actor = await manager(db);
      const placeId = await added(db, one);

      expect(await removeCleaningPlace(db, actor, placeId, TODAY)).toEqual({
        ok: true,
        value: NAME,
      });
      expect(await namesIn(db)).toEqual([]);
      const [kept] = await db
        .select()
        .from(dormCleaningPlaces)
        .where(eq(dormCleaningPlaces.id, placeId));
      expect(kept).toMatchObject({ removedFrom: TODAY, deletedBy: actor.id });

      expect(await restoreCleaningPlace(db, actor, placeId)).toEqual({
        ok: true,
        value: NAME,
      });
      expect(await namesIn(db)).toEqual([NAME]);
    });
  });

  it("lets the name be used again once the place is removed, and then refuses Urungkan", async () => {
    await inTestDatabase(async (db) => {
      const { one } = await addRooms(db);
      const actor = await manager(db);
      const placeId = await added(db, one);
      await removeCleaningPlace(db, actor, placeId, TODAY);

      await added(db, one, NAME.toUpperCase());

      expect(await restoreCleaningPlace(db, actor, placeId)).toEqual(TAKEN);
      expect(await namesIn(db)).toEqual([NAME.toUpperCase()]);
    });
  });

  it("refuses to remove a place twice, and to bring back one removed by someone else", async () => {
    await inTestDatabase(async (db) => {
      const { one } = await addRooms(db);
      const actor = await manager(db);
      const other = await addTestActor(db, "BAM Uji Tempat", ["bam_bphk"]);
      const placeId = await added(db, one);
      await removeCleaningPlace(db, actor, placeId, TODAY);

      expect(await removeCleaningPlace(db, actor, placeId, TODAY)).toEqual(
        NOT_FOUND,
      );
      expect(await restoreCleaningPlace(db, other, placeId)).toEqual(NOT_FOUND);
      expect(await restoreCleaningPlace(db, actor, NO_PLACE)).toEqual(
        NOT_FOUND,
      );
    });
  });

  it.each(READ_ONLY)("refuses %s both, and changes nothing", async (role) => {
    await inTestDatabase(async (db) => {
      const { one } = await addRooms(db);
      const actor = await manager(db);
      const placeId = await added(db, one);
      const reader = await addTestActor(db, "Pembaca Uji Tempat", [role]);

      expect(await removeCleaningPlace(db, reader, placeId, TODAY)).toEqual(
        NOT_ALLOWED,
      );
      expect(await namesIn(db)).toEqual([NAME]);

      await removeCleaningPlace(db, actor, placeId, TODAY);
      expect(await restoreCleaningPlace(db, reader, placeId)).toEqual(
        NOT_ALLOWED,
      );
      expect(await namesIn(db)).toEqual([]);
    });
  });
});
