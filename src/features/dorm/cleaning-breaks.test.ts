import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  dormCleaningBreaks,
  dormCleaningDuties,
  dormCleaningPhotos,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
  placeTestResident,
} from "@/dorms/test-records";
import { memoryStore } from "@/files/memory-store";
import { dayWords } from "./activity-words";
import { setCleaningBreak } from "./cleaning-break-set";
import {
  endCleaningBreak,
  readBreaksFrom,
  readDayOff,
} from "./cleaning-breaks";
import { assignOwnRooms } from "./cleaning-duties";
import { validatedNotMet } from "./cleaning-messages";
import { countDutiesOn, readOwnRoomPage } from "./cleaning-schedule";
import { makeDailyCleaningDuties } from "./daily-cleaning";
import { judgeDuty } from "./judge-cleaning";
import { sendCleaningPhoto } from "./send-cleaning-photo";
import { testCleaningPhoto } from "./test-cleaning-proofs";
import { addTestActor, type TestActor } from "./test-records";
import { sendBackDuty, validateDuty } from "./validate-cleaning";

const inTestDatabase = withTestDatabase();

/*
 * No academic period runs on these days, so only Pembibitan and
 * Internasional students live in a dorm, in Wismantara. The days, room
 * numbers and NIMs here are used by no other file of checks: two checks
 * that make the duties of one day wait for each other.
 */
const DORM = "wismantara_putri" as const;
const YESTERDAY = "7954-03-01";
const TODAY = "7954-03-02";
const TOMORROW = "7954-03-03";
const LAST_DAY = "7954-03-04";
const DAY_AFTER = "7954-03-05";
const REASON = "Libur Uji";
const DAY_OFF = { ok: false, error: `Pembersihan libur: ${REASON}` };
const NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak mengelola pembersihan asrama.",
};
const MANAGERS: RoleId[] = [
  "dorm_manager",
  "bam_bphk",
  "bam_household",
  "bam_kabid_sisfo",
];
const OTHERS: RoleId[] = [
  "head_of_unit",
  "director",
  "head_of_program",
  "student",
  "bam_compliance",
  "mentor",
];

interface Setting {
  manager: TestActor;
  roomId: string;
  resident: TestActor;
}

/** A room of Wismantara Putri with one student, and who manages it. */
async function setUp(db: Database): Promise<Setting> {
  const program = await addTestProgram(db, "Prodi Uji Libur");
  const roomId = await addTestRoom(db, { dorm: DORM, number: "UL101" });
  const studentId = await addTestStudent(db, program, {
    nim: "9982430001",
    name: "Penghuni Uji Libur",
    isSeedling: true,
  });
  await placeTestResident(db, roomId, studentId);
  return {
    manager: await addTestActor(db, "Pengelola Uji Libur", ["dorm_manager"]),
    roomId,
    resident: await addTestActor(
      db,
      "Penghuni Uji Libur",
      ["student"],
      studentId,
    ),
  };
}

function sentBreak(startsOn: string, endsOn: string) {
  return { dorm: DORM as string, startsOn, endsOn, reason: REASON };
}

/** Turns cleaning off from a day to a day, and gives back the break's id. */
async function addBreak(
  db: Database,
  actor: TestActor,
  startsOn: string,
  endsOn: string,
): Promise<string> {
  const sent = sentBreak(startsOn, endsOn);
  const saved = await setCleaningBreak(db, actor, sent, TODAY);
  if (!saved.ok) throw new Error(saved.error);
  const [kept] = await readBreaksFrom(db, [DORM], TODAY);
  if (!kept) throw new Error("The break was not found.");
  return kept.id;
}

/** The duty of the room on a day, made by the app. */
async function dutyOn(db: Database, day: string): Promise<string> {
  await makeDailyCleaningDuties(db, day);
  const [duty] = await db
    .select({ id: dormCleaningDuties.id })
    .from(dormCleaningDuties)
    .where(eq(dormCleaningDuties.day, day));
  if (!duty) throw new Error("The duty was not made.");
  return duty.id;
}

function shownOn(db: Database, day: string): Promise<number> {
  return countDutiesOn(db, [DORM], day);
}

describe("setCleaningBreak", () => {
  it.each(MANAGERS)(
    "lets %s turn cleaning off in one dorm, and then no duty is made there on those days",
    async (role) => {
      await inTestDatabase(async (db) => {
        await setUp(db);
        const actor = await addTestActor(db, "Petugas Uji Libur", [role]);

        const saved = await setCleaningBreak(
          db,
          actor,
          sentBreak(TODAY, LAST_DAY),
          TODAY,
        );

        expect(saved).toEqual({
          ok: true,
          value: `Pembersihan Asrama Wismantara Putri diliburkan ${dayWords(TODAY)} sampai ${dayWords(LAST_DAY)}.`,
        });
        expect(await readDayOff(db, DORM, YESTERDAY)).toBeNull();
        expect(await readDayOff(db, DORM, TODAY)).toBe(REASON);
        expect(await readDayOff(db, DORM, LAST_DAY)).toBe(REASON);
        expect(await readDayOff(db, DORM, DAY_AFTER)).toBeNull();
        expect(await readDayOff(db, "wismantara_putra", TODAY)).toBeNull();
        for (const day of [TODAY, LAST_DAY, DAY_AFTER]) {
          await makeDailyCleaningDuties(db, day);
        }
        expect(await shownOn(db, TODAY)).toBe(0);
        expect(await shownOn(db, LAST_DAY)).toBe(0);
        expect(await shownOn(db, DAY_AFTER)).toBe(1);
      });
    },
  );

  it.each(OTHERS)("refuses %s, and turns nothing off", async (role) => {
    await inTestDatabase(async (db) => {
      const actor = await addTestActor(db, "Petugas Uji Libur", [role]);
      const sent = sentBreak(TODAY, TODAY);

      expect(await setCleaningBreak(db, actor, sent, TODAY)).toEqual(
        NOT_ALLOWED,
      );
      expect(await db.select().from(dormCleaningBreaks)).toEqual([]);
    });
  });

  it("refuses a day gone by, and saves nothing", async () => {
    await inTestDatabase(async (db) => {
      const { manager } = await setUp(db);
      const sent = sentBreak(YESTERDAY, TODAY);

      expect((await setCleaningBreak(db, manager, sent, TODAY)).ok).toBe(false);
      expect(await db.select().from(dormCleaningBreaks)).toEqual([]);
    });
  });

  it("hides the duties of a day already started, keeps their photos and says so, and shows them again once ended", async () => {
    await inTestDatabase(async (db) => {
      const { manager, resident } = await setUp(db);
      const dutyId = await dutyOn(db, TODAY);
      await db.insert(dormCleaningPhotos).values({
        id: crypto.randomUUID(),
        dutyId,
        side: "before",
        sentBy: resident.studentId ?? "",
        sentAt: new Date(),
      });

      const saved = await setCleaningBreak(
        db,
        manager,
        sentBreak(TODAY, TODAY),
        TODAY,
      );

      expect(saved).toEqual({
        ok: true,
        value: `Pembersihan Asrama Wismantara Putri diliburkan ${dayWords(TODAY)}. Bukti 1 tugas tetap tersimpan, tetapi tidak dinilai.`,
      });
      expect(await shownOn(db, TODAY)).toBe(0);
      expect((await readOwnRoomPage(db, DORM, TODAY, 1)).matching).toBe(0);
      expect(await db.select().from(dormCleaningPhotos)).toHaveLength(1);

      const [kept] = await readBreaksFrom(db, [DORM], TODAY);
      await endCleaningBreak(db, manager, kept?.id ?? "", TODAY);
      expect(await shownOn(db, TODAY)).toBe(1);
    });
  });

  it("moves a Pembersihan ulang nobody did yet to the first day after it, and says so", async () => {
    await inTestDatabase(async (db) => {
      const { manager } = await setUp(db);
      const judge = await addTestActor(db, "Penilai Uji Libur", [
        "bam_household",
      ]);
      const dutyId = await dutyOn(db, TODAY);
      const judgement = { dutyId, result: "not_met", note: "Masih kotor." };
      await judgeDuty(db, judge, judgement, TODAY);
      await validateDuty(db, manager, dutyId, TODAY);

      const saved = await setCleaningBreak(
        db,
        manager,
        sentBreak(TOMORROW, LAST_DAY),
        TODAY,
      );

      expect(saved).toEqual({
        ok: true,
        value: `Pembersihan Asrama Wismantara Putri diliburkan ${dayWords(TOMORROW)} sampai ${dayWords(LAST_DAY)}. 1 pembersihan ulang dipindah ke hari pertama sesudah libur.`,
      });
      const repeats = await db
        .select({ day: dormCleaningDuties.day })
        .from(dormCleaningDuties)
        .where(eq(dormCleaningDuties.repeatOf, dutyId));
      expect(repeats).toEqual([{ day: DAY_AFTER }]);
    });
  });

  it("keeps a duty BAM judged before, with its judgement, and says so", async () => {
    await inTestDatabase(async (db) => {
      const { manager } = await setUp(db);
      const judge = await addTestActor(db, "Penilai Uji Libur", [
        "bam_household",
      ]);
      const dutyId = await dutyOn(db, TODAY);
      const judgement = { dutyId, result: "not_met", note: "Masih kotor." };
      expect((await judgeDuty(db, judge, judgement, TODAY)).ok).toBe(true);

      const saved = await setCleaningBreak(
        db,
        manager,
        sentBreak(TODAY, TODAY),
        TODAY,
      );

      expect(saved).toEqual({
        ok: true,
        value: `Pembersihan Asrama Wismantara Putri diliburkan ${dayWords(TODAY)}. 1 tugas yang sudah dinilai tetap tersimpan dengan nilainya.`,
      });
      const { duties } = await readOwnRoomPage(db, DORM, TODAY, 1);
      expect(duties.map((duty) => [duty.id, duty.result])).toEqual([
        [dutyId, "not_met"],
      ]);
    });
  });
});

describe("a day cleaning is off", () => {
  it("takes no duty by hand, no judgement and no proof", async () => {
    await inTestDatabase(async (db) => {
      const { manager, resident } = await setUp(db);
      const judge = await addTestActor(db, "Penilai Uji Libur", [
        "bam_household",
      ]);
      const dutyId = await dutyOn(db, TODAY);
      await addBreak(db, manager, TODAY, TOMORROW);

      const given = { dorm: DORM, day: TOMORROW };
      expect(await assignOwnRooms(db, manager, given, TODAY)).toEqual(DAY_OFF);
      const judgement = { dutyId, result: "not_met", note: "Masih kotor." };
      expect(await judgeDuty(db, judge, judgement, TODAY)).toEqual(DAY_OFF);
      const proof = {
        dutyId,
        photoId: crypto.randomUUID(),
        side: "before",
        ticked: [],
      };
      const photo = testCleaningPhoto();
      const at = new Date(`${TODAY}T05:30:00+07:00`);
      expect(
        await sendCleaningPhoto(db, memoryStore(), resident, proof, photo, at),
      ).toEqual(DAY_OFF);

      expect(await db.select().from(dormCleaningPhotos)).toEqual([]);
      const [kept] = await db.select().from(dormCleaningDuties);
      expect(kept?.status).toBe("scheduled");
    });
  });

  it("still lets BAM judge again a duty whose judgement was sent back", async () => {
    await inTestDatabase(async (db) => {
      const { manager } = await setUp(db);
      const judge = await addTestActor(db, "Penilai Uji Libur", [
        "bam_household",
      ]);
      const dutyId = await dutyOn(db, TODAY);
      const judgement = { dutyId, result: "not_met", note: "Masih kotor." };
      await judgeDuty(db, judge, judgement, TODAY);
      await addBreak(db, manager, TODAY, TODAY);
      const reason = "Fotonya belum dilihat.";
      expect((await sendBackDuty(db, manager, dutyId, reason)).ok).toBe(true);

      expect((await judgeDuty(db, judge, judgement, TODAY)).ok).toBe(true);
    });
  });

  it("takes no Pembersihan ulang: that goes to the first day after it", async () => {
    await inTestDatabase(async (db) => {
      const { manager } = await setUp(db);
      const judge = await addTestActor(db, "Penilai Uji Libur", [
        "bam_household",
      ]);
      const dutyId = await dutyOn(db, TODAY);
      const judgement = { dutyId, result: "not_met", note: "Masih kotor." };
      await judgeDuty(db, judge, judgement, TODAY);
      await addBreak(db, manager, TOMORROW, LAST_DAY);

      expect(await validateDuty(db, manager, dutyId, TODAY)).toEqual({
        ok: true,
        value: validatedNotMet(dayWords(DAY_AFTER)),
      });
    });
  });
});

describe("endCleaningBreak", () => {
  it("starts cleaning again today, with the duties of today, and keeps the days gone by off", async () => {
    await inTestDatabase(async (db) => {
      const { manager } = await setUp(db);
      const breakId = await addBreak(db, manager, TODAY, LAST_DAY);
      await makeDailyCleaningDuties(db, TOMORROW);
      expect(await shownOn(db, TOMORROW)).toBe(0);

      const ended = await endCleaningBreak(db, manager, breakId, TOMORROW);
      await makeDailyCleaningDuties(db, TOMORROW);

      expect(ended).toEqual({ ok: true, value: "Libur diakhiri." });
      expect(await readDayOff(db, DORM, TODAY)).toBe(REASON);
      expect(await readDayOff(db, DORM, TOMORROW)).toBeNull();
      expect(await shownOn(db, TOMORROW)).toBe(1);
      expect(await readBreaksFrom(db, [DORM], TOMORROW)).toEqual([]);
    });
  });

  it("takes back a break still to come, and refuses one that ended or is not there", async () => {
    await inTestDatabase(async (db) => {
      const { manager } = await setUp(db);
      const breakId = await addBreak(db, manager, TOMORROW, LAST_DAY);

      expect((await endCleaningBreak(db, manager, breakId, TODAY)).ok).toBe(
        true,
      );
      expect(await readDayOff(db, DORM, LAST_DAY)).toBeNull();
      for (const gone of [breakId, crypto.randomUUID(), "x"]) {
        expect(await endCleaningBreak(db, manager, gone, TODAY)).toEqual({
          ok: false,
          error: "Libur ini sudah berakhir. Muat ulang halaman.",
        });
      }
    });
  });

  it.each(OTHERS)("refuses %s, and cleaning stays off", async (role) => {
    await inTestDatabase(async (db) => {
      const { manager } = await setUp(db);
      const breakId = await addBreak(db, manager, TODAY, LAST_DAY);
      const actor = await addTestActor(db, "Petugas Uji Libur", [role]);

      expect(await endCleaningBreak(db, actor, breakId, TODAY)).toEqual(
        NOT_ALLOWED,
      );
      expect(await readDayOff(db, DORM, TODAY)).toBe(REASON);
    });
  });
});
