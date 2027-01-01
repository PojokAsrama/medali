// Sample Tahun akademik of this file: those of the app's sample data.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { readCleaningPlaces } from "@/features/dorm/cleaning-place-list";
import { readCleaningProposals } from "@/features/dorm/cleaning-proposals";
import { EVERYONE } from "@/features/dorm/test-records";
import type { Database } from "./connect";
import {
  SAMPLE_DUTY_DORMS,
  SAMPLE_PLACES_TO_SET,
  SAMPLE_SECTORS,
  SAMPLE_UNSET_DORMS,
  sampleTurnsStart,
} from "./sample-cleaning-sectors";
import {
  accountRoles,
  dormCleaningChanges,
  dormCleaningDuties,
  dormCleaningPhotos,
  dormCleaningPhotoTicks,
  dormRoomPlaces,
} from "./schema";
import { fillWithSampleData } from "./seed";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

// Loading the whole sample set takes seconds when every check runs at
// once, and it waits behind other checks that write the same tables.
describe("the sample dorm cleaning", { timeout: 20_000 }, () => {
  it("gives Dana Rakca and Cipta Bakti the places of the BAM list, each with its floor and room, and Wismantara places still to be set", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      for (const dorm of SAMPLE_DUTY_DORMS) {
        const places = await readCleaningPlaces(db, [dorm]);
        const kept = places.map(({ name, start }) => ({
          room: start?.firstRoomNumber,
          name,
        }));
        const byRoom = (one: { room?: string | null | undefined }) =>
          one.room ?? "";
        kept.sort((a, b) => byRoom(a).localeCompare(byRoom(b)));
        expect(kept).toEqual(SAMPLE_SECTORS[dorm]);
        for (const { start } of places) {
          expect(String(start?.floor)).toBe(start?.firstRoomNumber?.charAt(0));
          expect(start?.startsOn).toBe(sampleTurnsStart(campusDay()));
        }
      }
      for (const dorm of SAMPLE_UNSET_DORMS) {
        const places = await readCleaningPlaces(db, [dorm]);
        expect(places.map((place) => place.name).sort()).toEqual(
          [...SAMPLE_PLACES_TO_SET].sort(),
        );
        expect(places.every((place) => place.start === null)).toBe(true);
      }
    });
  });

  it("gives every sample room with residents of Dana Rakca and Cipta Bakti one duty on each of the three days before, with the judgements of some", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);
      const today = campusDay();

      const duties = await db.select().from(dormCleaningDuties);
      const lived = await db
        .selectDistinct({ roomId: dormRoomPlaces.roomId })
        .from(dormRoomPlaces);
      const [manager] = await db
        .select({ id: accountRoles.accountId })
        .from(accountRoles)
        .where(eq(accountRoles.role, "dorm_manager"));

      const first = duties.filter((duty) => duty.repeatOf === null);
      for (const dorm of SAMPLE_DUTY_DORMS) {
        for (const before of [1, 2, 3]) {
          const day = daysAfter(today, -before);
          const rooms = first
            .filter((duty) => duty.dorm === dorm && duty.day === day)
            .map((duty) => duty.roomNumber);
          expect(rooms.sort()).toEqual(
            SAMPLE_SECTORS[dorm].map((sector) => sector.room).sort(),
          );
        }
      }
      const livedIn = lived.map((place) => place.roomId);
      for (const duty of duties) {
        expect(["dana_rakca", "cipta_bakti"]).toContain(duty.dorm);
        expect(livedIn).toContain(duty.roomId);
        expect(duty.placeId).not.toBeNull();
        const isRepeat = duty.repeatOf !== null;
        expect(duty.createdBy).toBe(isRepeat ? manager?.id : null);
      }
      expect(first.every((duty) => duty.day < today)).toBe(true);

      // Read from the same sample set: loading it again for a check of its
      // own makes the whole run slower than its time allows.
      await expectSampleJudgements(db, duties, today);
    });
  });

  it("has a floor switched on in both dorms, whose duties give proposals", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const read = await readCleaningProposals(db, EVERYONE, new Date(), 1);
      expect(read.matching).toBeGreaterThan(0);
      expect(new Set(read.rows.map((row) => row.dorm))).toEqual(
        new Set(SAMPLE_DUTY_DORMS),
      );
    });
  });
});

/**
 * The past duties are judged by the sample BAM - Kerumahtanggaan and
 * validated, all but one, each one not met is repeated, and each step is
 * logged.
 */
async function expectSampleJudgements(
  db: Database,
  duties: (typeof dormCleaningDuties.$inferSelect)[],
  today: string,
): Promise<void> {
  const changes = await db.select().from(dormCleaningChanges);
  const [judge] = await db
    .select({ id: accountRoles.accountId })
    .from(accountRoles)
    .where(eq(accountRoles.role, "bam_household"));

  const judged = duties.filter((duty) => duty.status !== "scheduled");
  const validated = judged.filter((duty) => duty.status === "validated");
  const notMet = validated.filter((duty) => duty.result === "not_met");
  const repeats = duties.filter((duty) => duty.repeatOf !== null);
  expect(judged.length).toBeGreaterThan(0);
  expect(judged.length - validated.length).toBe(2);
  expect(notMet.length).toBeGreaterThan(0);
  for (const duty of judged) {
    expect(duty.day < today).toBe(true);
    expect(duty.judgedBy).toBe(judge?.id);
  }
  for (const duty of notMet) {
    expect(duty.judgeNote).not.toBe("");
    const repeat = repeats.find((each) => each.repeatOf === duty.id);
    expect(repeat).toMatchObject({
      placeId: duty.placeId,
      roomId: duty.roomId,
      status: "scheduled",
    });
    expect(repeat?.day).toBe(today);
  }
  expect(repeats).toHaveLength(notMet.length);
  expect(changes).toHaveLength(judged.length + validated.length);
  await expectSampleProofs(db, judged);
}

/**
 * Each duty judged Memenuhi has its photo before and its photo after,
 * sent by a resident of its room with every resident ticked: on time,
 * but late for each that still waits for Pengelola Asrama. Their files
 * come with the sample photos.
 */
async function expectSampleProofs(
  db: Database,
  judged: (typeof dormCleaningDuties.$inferSelect)[],
): Promise<void> {
  const photos = await db.select().from(dormCleaningPhotos);
  const ticks = await db.select().from(dormCleaningPhotoTicks);
  const places = await db.select().from(dormRoomPlaces);
  const met = judged.filter((duty) => duty.result === "met");
  expect(photos).toHaveLength(met.length * 2);
  for (const duty of met) {
    const ofDuty = photos.filter((photo) => photo.dutyId === duty.id);
    const after = ofDuty.find((photo) => photo.side === "after");
    expect(ofDuty.map((photo) => photo.side).sort()).toEqual([
      "after",
      "before",
    ]);
    const residents = places
      .filter((place) => place.roomId === duty.roomId)
      .map((place) => place.studentId);
    expect(residents).toContain(after?.sentBy);
    const ticked = ticks
      .filter((tick) => tick.photoId === after?.id)
      .map((tick) => tick.studentId);
    expect(ticked.sort()).toEqual(residents.sort());
    const isLate = campusTime(after?.sentAt ?? new Date()) > "06:00";
    expect(isLate).toBe(duty.status === "judged");
  }
  expect(photos.every((photo) => photo.photoKey === null)).toBe(true);
}
