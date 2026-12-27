// Sample NIMs of this file: 9987750100 to 9987750199.
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  dormCareRooms,
  dormHealthStatusChanges,
  healthNotes,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { CARE_PAGE_SIZE, type CareStay, readCareHistory } from "./care-history";
import {
  CARE_HISTORY_START,
  type CareHistoryParams,
  careHistoryAddress,
  careHistoryParts,
  readCareHistoryParams,
} from "./care-history-address";
import {
  DORM_HEALTH_START,
  dormHealthAddress,
  dormHealthParts,
  readDormHealthParams,
} from "./dorm-health-address";
import type { DormHealthStatus } from "./dorm-health-status-ids";
import {
  addHealthActor,
  addHealthGroup,
  type HealthActor,
} from "./test-health";

const inTestDatabase = withTestDatabase();

const TODAY = "2026-10-16";

/** A moment of October 2026 in campus time, such as "03T09:00". */
function campus(moment: string): Date {
  return new Date(`2026-10-${moment}:00+07:00`);
}

interface Line {
  at: string;
  /** Null for "Hapus". */
  status: DormHealthStatus | null;
  roomId?: string;
}

async function setUp(db: Database) {
  const programId = await addTestProgram(db, "Prodi Uji Riwayat Rawat");
  const kepala = await addHealthActor(db, "Kepala Uji Riwayat Rawat", [
    "head_of_unit",
  ]);
  const add = (nim: string, name: string, more = {}) =>
    addTestStudent(db, programId, { nim, name, isSeedling: true, ...more });

  /** Logs these lines of a student, each after the one before it. */
  async function log(studentId: string, lines: Line[]) {
    let before: Line = { at: "", status: null };
    for (const line of lines) {
      await db.insert(dormHealthStatusChanges).values({
        studentId,
        statusBefore: before.status,
        roomBefore: before.roomId ?? null,
        statusAfter: line.status,
        roomAfter: line.roomId ?? null,
        changedBy: kepala.id,
        changedAt: campus(line.at),
      });
      before = line;
    }
  }

  async function addRoom(name: string, kind: "isolation" | "accessible") {
    const [room] = await db
      .insert(dormCareRooms)
      .values({ name, kind, addedBy: kepala.id })
      .returning();
    if (!room) throw new Error("The room was not added.");
    return room.id;
  }

  async function addNote(
    studentId: string,
    examinedOn: string,
    advice: string,
    savedOn = examinedOn,
  ) {
    await db.insert(healthNotes).values({
      id: crypto.randomUUID(),
      studentId,
      examinedOn,
      otherHistory: "",
      medicine: "",
      advice,
      savedBy: kepala.id,
      savedAt: new Date(`${savedOn}T05:00:00Z`),
    });
  }

  return { programId, kepala, add, log, addRoom, addNote };
}

async function read(
  db: Database,
  actor: HealthActor,
  params: Partial<CareHistoryParams> = {},
) {
  const asked = { ...CARE_HISTORY_START, ...params };
  const history = await readCareHistory(db, actor, asked, TODAY);
  if (history === null) throw new Error("The history was not read.");
  return history;
}

function brief(stay: CareStay) {
  return [
    stay.status,
    stay.room?.name ?? null,
    stay.startedAt.toISOString(),
    stay.endedAt?.toISOString() ?? null,
  ];
}

const at = (moment: string) => campus(moment).toISOString();

describe("Riwayat perawatan", () => {
  it("ends a stay when the resident moves to another place or room, and at Sembuh, the newest first", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, add, log, addRoom } = await setUp(db);
      const ani = await add("9987750101", "Ani Riwayat Uji");
      const one = await addRoom("Ruang Uji 1", "isolation");
      const two = await addRoom("Ruang Uji 2", "accessible");
      await log(ani, [
        { at: "01T08:00", status: "hospital_inpatient" },
        { at: "03T09:00", status: "dorm_isolation", roomId: one },
        { at: "04T09:00", status: "dorm_isolation", roomId: two },
        { at: "06T10:00", status: "recovered" },
        { at: "10T07:00", status: "self_care" },
      ]);

      const { rows, matching } = await read(db, kepala);

      expect(matching).toBe(4);
      expect(rows.map(brief)).toEqual([
        ["self_care", null, at("10T07:00"), null],
        ["dorm_isolation", "Ruang Uji 2", at("04T09:00"), at("06T10:00")],
        ["dorm_isolation", "Ruang Uji 1", at("03T09:00"), at("04T09:00")],
        ["hospital_inpatient", null, at("01T08:00"), at("03T09:00")],
      ]);
      expect(rows[0]).toMatchObject({
        name: "Ani Riwayat Uji",
        nim: "9987750101",
        note: null,
      });
    });
  });

  it("leaves out a status replaced within 10 minutes, and joins what stood on both sides of it", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, add, log } = await setUp(db);
      const ani = await add("9987750102", "Ani Salah Pilih");
      const bea = await add("9987750103", "Bea Tepat Sepuluh");
      await log(ani, [
        { at: "01T08:00", status: "hospital_inpatient" },
        { at: "01T08:03", status: "clinic_isolation" },
        { at: "02T08:00", status: "recovered" },
        { at: "02T08:09", status: "clinic_isolation" },
        { at: "03T08:00", status: "recovered" },
      ]);
      await log(bea, [
        { at: "01T08:00", status: "hospital_inpatient" },
        { at: "01T08:10", status: "clinic_isolation" },
      ]);

      const ofAni = await read(db, kepala, { query: "Ani Salah" });
      expect(ofAni.rows.map(brief)).toEqual([
        ["clinic_isolation", null, at("01T08:03"), at("03T08:00")],
      ]);
      const ofBea = await read(db, kepala, { query: "9987750103" });
      expect(ofBea.rows.map(brief)).toEqual([
        ["clinic_isolation", null, at("01T08:10"), null],
        ["hospital_inpatient", null, at("01T08:00"), at("01T08:10")],
      ]);
    });
  });

  it("shows nothing logged up to the last Hapus", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, add, log } = await setUp(db);
      const ani = await add("9987750104", "Ani Dihapus Uji");
      await log(ani, [
        { at: "01T08:00", status: "hospital_inpatient" },
        { at: "03T08:00", status: "recovered" },
        { at: "04T08:00", status: null },
      ]);
      expect((await read(db, kepala)).rows).toEqual([]);

      await log(ani, [{ at: "05T08:00", status: "self_care" }]);
      const { rows } = await read(db, kepala);
      expect(rows.map(brief)).toEqual([
        ["self_care", null, at("05T08:00"), null],
      ]);
    });
  });

  it("shows with each stay the note saved last of those dated on or before its end, never a removed one", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, add, log, addNote } = await setUp(db);
      const ani = await add("9987750105", "Ani Catatan Uji");
      await log(ani, [
        { at: "01T08:00", status: "self_care" },
        { at: "03T06:30", status: "recovered" },
        { at: "05T08:00", status: "hospital_inpatient" },
        { at: "07T08:00", status: "recovered" },
        { at: "09T08:00", status: "clinic_isolation" },
      ]);
      await addNote(ani, "2026-10-04", "Catatan sesudah rawat pertama.");
      await addNote(ani, "2026-10-07", "Catatan hari terakhir di RS.");
      await addNote(ani, "2026-10-10", "Catatan terbaru.");

      const advices = async () => {
        const { rows } = await read(db, kepala);
        return rows.map((stay) => stay.note?.advice ?? null);
      };
      expect(await advices()).toEqual([
        "Catatan terbaru.",
        "Catatan hari terakhir di RS.",
        null,
      ]);

      // A correction with an earlier Tanggal, as the list shows it too.
      await addNote(ani, "2026-10-08", "Catatan dikoreksi.", "2026-10-11");
      expect(await advices()).toEqual([
        "Catatan dikoreksi.",
        "Catatan hari terakhir di RS.",
        null,
      ]);

      await db
        .update(healthNotes)
        .set({ removedBy: kepala.id, removedAt: new Date() });
      expect(await advices()).toEqual([null, null, null]);
    });
  });

  it("is searched by name and NIM and filtered by place, a difabel room apart from Isolasi Asrama", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, add, log, addRoom } = await setUp(db);
      const ani = await add("9987750106", "Ani Saring Uji");
      const bea = await add("9987750107", "Bea Saring Uji");
      const one = await addRoom("Ruang Uji 1", "isolation");
      const two = await addRoom("Ruang Uji 2", "accessible");
      await log(ani, [
        { at: "01T08:00", status: "dorm_isolation" },
        { at: "02T08:00", status: "dorm_isolation", roomId: one },
        { at: "03T08:00", status: "dorm_isolation", roomId: two },
      ]);
      await log(bea, [{ at: "04T08:00", status: "hospital_inpatient" }]);

      const count = async (params: Partial<CareHistoryParams>) =>
        (await read(db, kepala, params)).matching;
      expect(await count({ place: "dorm_isolation" })).toBe(2);
      expect(await count({ place: "accessible_room" })).toBe(1);
      expect(await count({ place: "hospital_inpatient" })).toBe(1);
      expect(await count({ place: "self_care" })).toBe(0);
      expect(await count({ query: "bea saring" })).toBe(1);
      expect(await count({ query: "9987750106", place: "all" })).toBe(3);
    });
  });

  it("shows 25 per page, and the last page when the address asks for more", async () => {
    await inTestDatabase(async (db) => {
      const { kepala, add, log } = await setUp(db);
      const ani = await add("9987750108", "Ani Halaman Uji");
      const lines = Array.from({ length: CARE_PAGE_SIZE + 1 }, (_, index) => ({
        at: `${String(index + 1).padStart(2, "0")}T08:00`,
        status:
          index % 2 === 0
            ? ("self_care" as const)
            : ("hospital_inpatient" as const),
      }));
      await log(ani, lines);

      const first = await read(db, kepala);
      const beyond = await read(db, kepala, { page: 9 });

      expect(first.matching).toBe(CARE_PAGE_SIZE + 1);
      expect(first.rows).toHaveLength(CARE_PAGE_SIZE);
      expect(beyond.page).toBe(2);
      expect(beyond.rows).toHaveLength(1);
    });
  });

  it("holds a Pengasuh's own mentees only, and nobody who is Non aktif or lives in no dorm", async () => {
    await inTestDatabase(async (db) => {
      const { programId, kepala, add, log } = await setUp(db);
      const ani = await add("9987750109", "Ani Asuh Uji");
      const bea = await add("9987750110", "Bea Asuh Uji");
      const cici = await add("9987750111", "Cici Pergi Uji", {
        status: "inactive",
      });
      const dina = await add("9987750112", "Dina Luar Uji", {
        isSeedling: false,
      });
      for (const each of [ani, bea, cici, dina]) {
        await log(each, [{ at: "01T08:00", status: "self_care" }]);
      }
      const mentor = await addHealthActor(db, "Pengasuh Uji Riwayat", [
        "mentor",
      ]);
      await addHealthGroup(db, programId, [ani], mentor.id);

      const names = async (actor: HealthActor) =>
        (await read(db, actor)).rows.map((stay) => stay.name);
      expect(await names(mentor)).toEqual(["Ani Asuh Uji"]);
      expect(await names(kepala)).toEqual(["Ani Asuh Uji", "Bea Asuh Uji"]);
    });
  });

  it("is read by the roles that read the list of sick residents, and by no other", async () => {
    await inTestDatabase(async (db) => {
      const readers: RoleId[] = [
        "bam_health",
        "dorm_manager",
        "bam_bphk",
        "bam_kabid_sisfo",
      ];
      const others: RoleId[] = [
        "director",
        "head_of_program",
        "student",
        "counsellor",
        "assessor",
        "bam_compliance",
      ];
      const readBy = async (role: RoleId) => {
        const actor = await addHealthActor(db, `Akun Riwayat ${role}`, [role]);
        return readCareHistory(db, actor, CARE_HISTORY_START, TODAY);
      };
      for (const role of readers) expect(await readBy(role)).not.toBeNull();
      for (const role of others) expect(await readBy(role)).toBeNull();
    });
  });
});

describe("the address of Riwayat perawatan", () => {
  it("is read back as it was written", () => {
    const params: CareHistoryParams = {
      query: "ani",
      place: "accessible_room",
      page: 3,
    };
    const address = careHistoryAddress(params);
    expect(address).toBe(
      "/asrama/sehat?carirawat=ani&tempat=ruang-difabel&halrawat=3",
    );
    const sent = Object.fromEntries(new URL(address, "http://x").searchParams);
    expect(readCareHistoryParams(sent)).toEqual(params);
    expect(careHistoryAddress(CARE_HISTORY_START)).toBe("/asrama/sehat");
  });

  it("and that of the list above each keep the other's choices", () => {
    const care = { ...CARE_HISTORY_START, place: "accessible_room" as const };
    const list = {
      ...DORM_HEALTH_START,
      status: "recovered" as const,
      page: 2,
    };
    const paged = careHistoryAddress(care, dormHealthParts(list));
    const listed = dormHealthAddress(list, careHistoryParts(care));
    for (const address of [paged, listed]) {
      const sent = Object.fromEntries(
        new URL(address, "http://x").searchParams,
      );
      expect(readCareHistoryParams(sent)).toEqual(care);
      expect(readDormHealthParams(sent)).toEqual(list);
    }
  });

  it("counts what is not understood as not chosen", () => {
    expect(
      readCareHistoryParams({ tempat: "vip", halrawat: "0", carirawat: " " }),
    ).toEqual(CARE_HISTORY_START);
  });
});
