// Sample Tahun akademik of this file: 7643 to 7643.
// Sample NIMs of this file: 9990096700 to 9990096799.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  dormCleaningBreaks,
  dormCleaningChanges,
  dormCleaningDuties,
  dormCleaningPhotos,
  dormCleaningPhotoTicks,
  dormFloorAttendanceSwitches,
  dormHealthStatusChanges,
  dormLeaves,
  dormRooms,
  dormViolations,
  dormViolationTypes,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { CLEANING_TYPE_CODES } from "./cleaning-proposal";
import { readCleaningProposals } from "./cleaning-proposals";
import type { DormHealthStatus } from "./dorm-health-status-ids";
import { scheduleCleaningProposals } from "./schedule-cleaning-proposals";
import { addTestDuty, judgedBy } from "./test-cleaning";
import { addProofSetting, type ProofSetting } from "./test-cleaning-proofs";
import { addTestActor, EVERYONE, type TestActor } from "./test-records";
import { addTestViolation } from "./test-violations";
import {
  NOT_ALLOWED_TO_SCHEDULE,
  PROPOSALS_CHANGED,
} from "./violation-messages";
import { proposalKey } from "./violation-proposal-input";

const inTestDatabase = withTestDatabase();

const DAY = "7643-10-13";
const at = (time: string, day = DAY) => new Date(`${day}T${time}:00+07:00`);
// Sending closes at 09.00.
const NOW = at("10:00");

/** Two residents of a room with a duty on floor 2, which is on since the day before. */
async function setUp(db: Database): Promise<ProofSetting> {
  const setting = await addProofSetting(
    db,
    7643,
    DAY,
    ["9990096701", "9990096702", "9990096703"],
    ["PU201", "PU202"],
  );
  await db
    .update(dormRooms)
    .set({ floor: 2 })
    .where(eq(dormRooms.id, setting.roomId));
  // As the app makes it: by nobody, at the start of the day.
  await db
    .update(dormCleaningDuties)
    .set({ createdBy: null, createdAt: at("00:01") })
    .where(eq(dormCleaningDuties.id, setting.dutyId));
  await turn(db, setting, "7643-10-12", at("08:00", "7643-10-12"));
  return setting;
}

async function turn(
  db: Database,
  { manager }: ProofSetting,
  opensOn: string | null,
  changedAt: Date,
) {
  await db.insert(dormFloorAttendanceSwitches).values({
    dorm: "cipta_bakti",
    floor: 2,
    opensOn,
    changedBy: manager.id,
    changedAt,
  });
}

async function sendAfter(
  db: Database,
  { dutyId, ani }: ProofSetting,
  time: string,
  ticked: string[],
) {
  const photoId = crypto.randomUUID();
  await db.insert(dormCleaningPhotos).values({
    id: photoId,
    dutyId,
    side: "after",
    sentBy: ani.studentId,
    sentAt: at(time),
  });
  await db
    .insert(dormCleaningPhotoTicks)
    .values(ticked.map((studentId) => ({ photoId, studentId })));
}

/** Who is proposed, with what they missed, by name: Ani, then Bea. */
async function proposed(db: Database, now = NOW) {
  const read = await readCleaningProposals(db, EVERYONE, now, 1);
  expect(read.matching).toBe(read.rows.length);
  return read.rows.map((row) => [row.studentId, row.markWords, row.points]);
}

const NOT_SENT = "Bukti tidak dikirim";

describe("readCleaningProposals", () => {
  it("proposes every resident of a room that sent no photo after, once sending has closed, for 7 days", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea } = await setUp(db);
      const both = [
        [ani.studentId, NOT_SENT, 5],
        [bea.studentId, NOT_SENT, 5],
      ];

      expect(await proposed(db, at("09:04"))).toEqual([]);
      expect(await proposed(db, at("09:05"))).toEqual(both);
      expect(await proposed(db, at("10:00", "7643-10-20"))).toEqual(both);
      expect(await proposed(db, at("10:00", "7643-10-21"))).toEqual([]);
    });
  });

  it("proposes the ticked of a late photo as late and the others as absent, and nobody ticked on time", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const { ani, bea } = setting;
      await sendAfter(db, setting, "06:30", [ani.studentId]);

      expect(await proposed(db)).toEqual([
        [ani.studentId, "Bukti terlambat", 1],
        [bea.studentId, "Tidak dicentang ikut", 5],
      ]);

      await db.delete(dormCleaningPhotos);
      await sendAfter(db, setting, "05:50", [ani.studentId, bea.studentId]);
      expect(await proposed(db)).toEqual([]);
    });
  });

  it("proposes nothing on a floor that was not on from the opening to the closing", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);

      await turn(db, setting, null, at("08:00"));
      expect(await proposed(db)).toEqual([]);
      await turn(db, setting, DAY, at("08:30"));
      expect(await proposed(db)).toEqual([]);
      await db.delete(dormFloorAttendanceSwitches);
      await turn(db, setting, DAY, at("07:00"));
      expect(await proposed(db)).toEqual([]);
    });
  });

  it("proposes nothing for a duty given by hand, or a Libur ended, after sending opened, or on a day off", async () => {
    await inTestDatabase(async (db) => {
      const { manager } = await setUp(db);
      const given = (createdAt: Date, createdBy: string | null) =>
        db.update(dormCleaningDuties).set({ createdAt, createdBy });

      await given(at("07:00"), manager.id);
      expect(await proposed(db)).toEqual([]);
      await given(at("06:01"), null);
      expect(await proposed(db)).toEqual([]);
      await given(at("05:30"), null);
      expect(await proposed(db)).toHaveLength(2);

      await db.insert(dormCleaningBreaks).values({
        dorm: "cipta_bakti",
        startsOn: DAY,
        endsOn: DAY,
        reason: "Pesiar bersama",
        setBy: manager.id,
      });
      expect(await proposed(db)).toEqual([]);
      const ended = (deletedAt: Date) =>
        db
          .update(dormCleaningBreaks)
          .set({ removedFrom: DAY, deletedAt, deletedBy: manager.id });
      await ended(at("07:00"));
      expect(await proposed(db)).toEqual([]);
      await ended(at("04:00"));
      expect(await proposed(db)).toHaveLength(2);
    });
  });

  it("leaves out who was on approved leave during sending, and not one whose leave came after or who was back", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, manager } = await setUp(db);
      await db.insert(dormLeaves).values({
        id: crypto.randomUUID(),
        studentId: ani.studentId,
        kind: "outing",
        startsAt: at("08:30"),
        endsAt: at("16:00"),
        purpose: "Membeli buku kuliah",
        destination: "Bintaro",
        contact: "",
        status: "approved",
        sentAt: at("07:00"),
        decidedBy: manager.id,
        decidedAt: at("07:30"),
      });
      expect(await proposed(db)).toEqual([[bea.studentId, NOT_SENT, 5]]);

      await db.update(dormLeaves).set({ startsAt: at("09:30") });
      expect(await proposed(db)).toHaveLength(2);
      await db.update(dormLeaves).set({
        status: "completed",
        startsAt: at("02:00"),
        endsAt: at("07:00"),
        returnedAt: at("04:30"),
      });
      expect(await proposed(db)).toHaveLength(2);
    });
  });

  it("leaves out who was in isolation or an inpatient during sending, and not one who is so only now, was cared for in their room, or had recovered", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, manager } = await setUp(db);
      const set = (
        studentId: string,
        statusBefore: DormHealthStatus | null,
        statusAfter: DormHealthStatus,
        changedAt: Date,
      ) =>
        db.insert(dormHealthStatusChanges).values({
          studentId,
          statusBefore,
          statusAfter,
          changedBy: manager.id,
          changedAt,
        });
      const both = [
        [ani.studentId, NOT_SENT, 5],
        [bea.studentId, NOT_SENT, 5],
      ];

      await set(bea.studentId, null, "self_care", at("04:00"));
      await set(bea.studentId, "self_care", "hospital_inpatient", at("09:30"));
      expect(await proposed(db)).toEqual(both);

      const before = "7643-10-12";
      await set(ani.studentId, null, "dorm_isolation", at("12:00", before));
      expect(await proposed(db)).toEqual([[bea.studentId, NOT_SENT, 5]]);
      await set(ani.studentId, "dorm_isolation", "recovered", at("04:00"));
      expect(await proposed(db)).toEqual(both);
    });
  });

  it("leaves out who has one of the two types that day already, not one of another day or type, or cancelled", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, manager } = await setUp(db);
      const [late] = await db
        .select({ id: dormViolationTypes.id })
        .from(dormViolationTypes)
        .where(eq(dormViolationTypes.code, CLEANING_TYPE_CODES.late));
      const typed = { typeId: late?.id ?? null, points: 1 };
      await addTestViolation(db, bea.studentId, manager.id, DAY);
      await addTestViolation(
        db,
        bea.studentId,
        manager.id,
        "7643-10-12",
        typed,
      );
      await addTestViolation(db, bea.studentId, manager.id, DAY, {
        ...typed,
        cancelledBy: manager.id,
        cancelledAt: at("20:30"),
      });
      expect(await proposed(db)).toHaveLength(2);

      await addTestViolation(db, ani.studentId, manager.id, DAY, typed);
      expect(await proposed(db)).toEqual([[bea.studentId, NOT_SENT, 5]]);
    });
  });

  /** Judges the duty of the room as BAM does: on the row and in the log. */
  async function judge(
    db: Database,
    { dutyId, manager }: ProofSetting,
    judgedAt: Date,
  ) {
    await db
      .update(dormCleaningDuties)
      .set({ ...judgedBy(manager.id, "not_met"), judgedAt })
      .where(eq(dormCleaningDuties.id, dutyId));
    await db.insert(dormCleaningChanges).values({
      dutyId,
      changedBy: manager.id,
      changedAt: judgedAt,
      step: "judged",
      result: "not_met",
      note: "Lantai belum dipel.",
    });
  }

  it("accuses nobody of a duty judged before sending closed, when nobody could send any more", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      await judge(db, setting, at("05:20"));

      expect(await proposed(db)).toEqual([]);
    });
  });

  it("accuses nobody of a judged duty on a day that was made off afterwards", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      await judge(db, setting, at("09:30"));
      expect(await proposed(db)).toHaveLength(2);

      await db.insert(dormCleaningBreaks).values({
        dorm: "cipta_bakti",
        startsOn: DAY,
        endsOn: DAY,
        reason: "Pesiar bersama",
        setBy: setting.manager.id,
      });
      expect(await proposed(db)).toEqual([]);
    });
  });

  it("leaves out who was ticked that day in the room they moved from", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const left = await addTestDuty(
        db,
        { room: "PU203", place: "Tempat Uji Pindah Kamar" },
        { day: DAY },
      );
      await sendAfter(db, { ...setting, dutyId: left.id }, "05:40", [
        setting.ani.studentId,
      ]);

      expect(await proposed(db)).toEqual([
        [setting.bea.studentId, NOT_SENT, 5],
      ]);
    });
  });

  it("proposes nothing of a type that is off", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      await db
        .update(dormViolationTypes)
        .set({ active: false })
        .where(eq(dormViolationTypes.code, CLEANING_TYPE_CODES.absent));

      expect(await proposed(db)).toEqual([]);
    });
  });
});

describe("scheduleCleaningProposals", () => {
  const sentOf = (dutyId: string, ...studentIds: string[]) => ({
    picks: studentIds.map((studentId) =>
      proposalKey({ countId: dutyId, studentId }),
    ),
    punishment: "warning",
    otherPunishment: "",
  });

  function press(
    db: Database,
    actor: TestActor,
    sent: ReturnType<typeof sentOf>,
    key: string = crypto.randomUUID(),
  ) {
    const account = { ...actor, studyProgramId: null };
    return scheduleCleaningProposals(db, account, key, sent, NOW);
  }

  it("makes a violation of each tick at 19.45, once, which leaves the list", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, dutyId } = await setUp(db);
      const ki = await addTestActor(db, "KI Uji Bersih", ["bam_compliance"]);
      const key = crypto.randomUUID();
      const sent = sentOf(dutyId, ani.studentId);
      const answer = {
        ok: true,
        value: { count: 1, announcedAt: at("19:45") },
      };

      expect(await press(db, ki, sent, key)).toEqual(answer);
      expect(await press(db, ki, sent, key)).toEqual(answer);
      expect(await press(db, ki, sent)).toEqual(PROPOSALS_CHANGED);

      const kept = await db
        .select()
        .from(dormViolations)
        .where(eq(dormViolations.cleaningDutyId, dutyId));
      expect(kept).toHaveLength(1);
      expect(kept[0]).toMatchObject({
        studentId: ani.studentId,
        day: DAY,
        points: 5,
        attendanceCountId: null,
      });
      expect(await proposed(db)).toEqual([[bea.studentId, NOT_SENT, 5]]);
    });
  });

  it("brings back one cancelled before its announcement", async () => {
    await inTestDatabase(async (db) => {
      const { ani, dutyId } = await setUp(db);
      const ki = await addTestActor(db, "KI Uji Bersih", ["bam_compliance"]);
      await press(db, ki, sentOf(dutyId, ani.studentId));

      await db
        .update(dormViolations)
        .set({ cancelledBy: ki.id, cancelledAt: at("12:00") });
      expect(await proposed(db)).toHaveLength(2);
    });
  });

  it("refuses a role without the right, and who is no proposal, with nothing kept", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, cici, manager, dutyId } = await setUp(db);
      const ki = await addTestActor(db, "KI Uji Bersih", ["bam_compliance"]);

      expect(await press(db, manager, sentOf(dutyId, ani.studentId))).toEqual(
        NOT_ALLOWED_TO_SCHEDULE,
      );
      expect(
        await press(db, ki, sentOf(dutyId, bea.studentId, cici.studentId)),
      ).toEqual(PROPOSALS_CHANGED);
      expect(await proposed(db)).toHaveLength(2);
    });
  });
});
