import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
  placeTestResident,
} from "@/dorms/test-records";
import { type SentPaste, savePastedPlaces } from "./cleaning-paste-store";
import { readCleaningPlaces } from "./cleaning-place-list";

const inTestDatabase = withTestDatabase();

/*
 * The place names, room numbers and NIMs here are used by no other file of
 * checks. No academic period runs, so only Pembibitan and Internasional
 * students live in a dorm, in Wismantara.
 */
const DORM = "wismantara_putri" as const;
const TODAY = "2026-10-13";
/** Two Senin. */
const MONDAY = "2026-10-12";
const NEXT_MONDAY = "2026-10-19";
const MANAGERS: RoleId[] = [
  "dorm_manager",
  "bam_bphk",
  "bam_household",
  "bam_kabid_sisfo",
];
const READ_ONLY: RoleId[] = ["head_of_unit", "student", "bam_compliance"];
const LIST = "Lorong Uji Tempel - TL201\nTangga Uji Tempel - TL202";

async function addRooms(db: Database): Promise<void> {
  const program = await addTestProgram(db, "Prodi Uji Tempel");
  const lived = [
    { number: "TL201", nim: "9982410101" },
    { number: "TL202", nim: "9982410102" },
  ];
  for (const { number, nim } of lived) {
    const roomId = await addTestRoom(db, { dorm: DORM, number, floor: 2 });
    const name = `Penghuni Uji ${nim}`;
    const student = { nim, name, sex: "female", isSeedling: true } as const;
    const studentId = await addTestStudent(db, program, student);
    await placeTestResident(db, roomId, studentId);
  }
  await addTestRoom(db, { dorm: DORM, number: "TL203", floor: 2 });
}

function save(
  db: Database,
  sent: Partial<SentPaste> = {},
  role: RoleId = "dorm_manager",
) {
  const list = { dorm: DORM, floor: "2", startsOn: MONDAY, list: LIST };
  return savePastedPlaces(db, { roles: [role] }, { ...list, ...sent }, TODAY);
}

async function startsIn(db: Database) {
  const places = await readCleaningPlaces(db, [DORM]);
  return places.map(({ name, start }) => [
    name,
    start?.floor,
    start?.firstRoomNumber,
    start?.startsOn,
  ]);
}

const KEPT = [
  ["Lorong Uji Tempel", 2, "TL201", MONDAY],
  ["Tangga Uji Tempel", 2, "TL202", MONDAY],
];

describe("savePastedPlaces", () => {
  it.each(MANAGERS)("lets %s add the places of a floor", async (role) => {
    await inTestDatabase(async (db) => {
      await addRooms(db);

      const saved = await save(db, {}, role);

      expect(saved).toEqual({ ok: true, value: { floor: 2, places: 2 } });
      expect(await startsIn(db)).toEqual(KEPT);
    });
  });

  it.each(READ_ONLY)("refuses %s", async (role) => {
    await inTestDatabase(async (db) => {
      await addRooms(db);

      expect((await save(db, {}, role)).ok).toBe(false);
      expect(await startsIn(db)).toEqual([]);
    });
  });

  it("gives places it has already their new start, and leaves the others", async () => {
    await inTestDatabase(async (db) => {
      await addRooms(db);
      await save(db);

      const again = await save(db, {
        startsOn: NEXT_MONDAY,
        list: "TANGGA Uji Tempel - TL201",
      });

      expect(again.ok).toBe(true);
      expect(await startsIn(db)).toEqual([
        KEPT[0],
        ["TANGGA Uji Tempel", 2, "TL201", NEXT_MONDAY],
      ]);
    });
  });

  it("saves nothing when one line is refused, such as a room nobody lives in", async () => {
    await inTestDatabase(async (db) => {
      await addRooms(db);

      expect(await save(db, { list: `${LIST}\nGudang - TL203` })).toEqual({
        ok: false,
        error:
          "Baris 3: Kamar TL203 tidak ada di lantai 2 atau tidak berisi mahasiswa.",
      });
      expect(await startsIn(db)).toEqual([]);
    });
  });

  it("refuses a dorm or a floor that is not one, a day that is none, and an empty list", async () => {
    await inTestDatabase(async (db) => {
      await addRooms(db);
      const refused: Partial<SentPaste>[] = [
        { dorm: "rumah" },
        { floor: "3" },
        { floor: "dua" },
        { startsOn: "2026-02-30" },
        { list: " " },
      ];

      for (const sent of refused) expect((await save(db, sent)).ok).toBe(false);
      expect(await startsIn(db)).toEqual([]);
    });
  });
});
