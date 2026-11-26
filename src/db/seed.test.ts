// Sample Tahun akademik of this file: those of the app's sample data.
import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { campusDay } from "@/academic-periods/campus-day";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { COMMANDER_DORMS } from "@/dorms/floor-commanders";
import { readStudentDorm } from "@/features/dorm/student-dorm";
import {
  SAMPLE_ACCOUNTS,
  SAMPLE_PPKS_ACTIVITIES,
  SAMPLE_SPECIAL_ACTIVITIES,
  SAMPLE_STUDENTS,
  samplePeriods,
} from "./sample-data";
import {
  SAMPLE_COMPANIONS,
  SAMPLE_ROOMS,
  type SampleRoom,
  sampleCommanderRooms,
  sampleFirstYears,
} from "./sample-dorms";
import {
  academicPeriodChanges,
  academicPeriods,
  accounts,
  dormCompanions,
  dormRoomPlaces,
  dormRooms,
  ppksActivities,
  students,
} from "./schema";
import { fillWithSampleData } from "./seed";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

function firstYearsOfToday() {
  const [running] = samplePeriods(campusDay());
  if (!running) throw new Error("There are no sample periods.");
  return sampleFirstYears(running.startYear);
}

/** The sample rooms of a dorm, the floor commander rooms among them. */
function roomsOf(dorm: DormId): SampleRoom[] {
  const commanderDorm = COMMANDER_DORMS.find((one) => one === dorm);
  if (!commanderDorm) return SAMPLE_ROOMS;
  return [...SAMPLE_ROOMS, ...sampleCommanderRooms(commanderDorm)];
}

function placedIn(dorm: DormId): number {
  return roomsOf(dorm).reduce((sum, room) => sum + room.placed, 0);
}

// Loading the whole sample set takes seconds when every check runs at
// once, and it waits behind other checks that write the same tables.
describe("fillWithSampleData", { timeout: 20_000 }, () => {
  it("adds every sample student, those in their first year today, and rooms on a few floors of each dorm with some of its residents placed", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const added = await db.select({ nim: students.nim }).from(students);
      const sample = [...SAMPLE_STUDENTS, ...firstYearsOfToday()];
      expect(added.map((student) => student.nim).sort()).toEqual(
        sample.map((student) => student.nim).sort(),
      );

      const rooms = await db.select().from(dormRooms);
      const placed = await db
        .select({ studentId: dormRoomPlaces.studentId, dorm: dormRooms.dorm })
        .from(dormRoomPlaces)
        .innerJoin(dormRooms, eq(dormRooms.id, dormRoomPlaces.roomId));
      for (const dorm of DORM_IDS) {
        const inDorm = rooms.filter((room) => room.dorm === dorm);
        expect(inDorm).toHaveLength(roomsOf(dorm).length);
        const floors = new Set(inDorm.map((room) => room.floor));
        expect(floors.size).toBeGreaterThanOrEqual(3);

        const placedInDorm = placed.filter((place) => place.dorm === dorm);
        expect(placedInDorm).toHaveLength(placedIn(dorm));
        const livesIn = await Promise.all(
          placedInDorm.map((place) => readStudentDorm(db, place.studentId)),
        );
        expect(livesIn).toEqual(placedInDorm.map(() => dorm));
      }
    });
  });

  it("names the sample kakak pendamping, none of them in a room", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const named = await db
        .select({
          nim: students.nim,
          dorm: dormCompanions.dorm,
          note: dormCompanions.note,
          isActive: dormCompanions.isActive,
          roomId: dormCompanions.roomId,
        })
        .from(dormCompanions)
        .innerJoin(students, eq(students.id, dormCompanions.studentId))
        .orderBy(asc(students.nim));
      const sample = SAMPLE_COMPANIONS.map((one) => ({ ...one, roomId: null }));
      expect(named).toEqual(
        sample.sort((one, other) => one.nim.localeCompare(other.nim)),
      );
    });
  });

  it("adds the sample PPKS activities and the special ones, which have no semester, changed by the sample Kepala Unit", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const added = await db
        .select({
          name: ppksActivities.name,
          semester: ppksActivities.semester,
          by: accounts.name,
        })
        .from(ppksActivities)
        .innerJoin(accounts, eq(accounts.id, ppksActivities.changedBy));
      const namesOf = (list: { name: string }[]) =>
        list.map((activity) => activity.name).sort();
      expect(
        namesOf(added.filter(({ semester }) => semester !== null)),
      ).toEqual(namesOf(SAMPLE_PPKS_ACTIVITIES));
      expect(
        namesOf(added.filter(({ semester }) => semester === null)),
      ).toEqual(namesOf(SAMPLE_SPECIAL_ACTIVITIES));
      for (const activity of added) {
        expect(activity.by).toBe(SAMPLE_ACCOUNTS[0]?.name);
      }
    });
  });

  it("adds the period of today and the three before it, each in the log", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const today = campusDay();
      const periods = await db.select().from(academicPeriods);
      expect(periods).toHaveLength(4);
      const running = periods.filter(
        (period) => period.startsOn <= today && today <= period.endsOn,
      );
      expect(running).toHaveLength(1);
      const earlier = periods.filter((period) => period.endsOn < today);
      expect(earlier).toHaveLength(3);

      const logged = await db
        .select({
          periodId: academicPeriodChanges.periodId,
          action: academicPeriodChanges.action,
          by: accounts.name,
        })
        .from(academicPeriodChanges)
        .innerJoin(accounts, eq(accounts.id, academicPeriodChanges.changedBy));
      expect(logged.map((line) => line.periodId).sort()).toEqual(
        periods.map((period) => period.id).sort(),
      );
      for (const line of logged) {
        expect(line.action).toBe("added");
        expect(line.by).toBe(SAMPLE_ACCOUNTS[0]?.name);
      }
    });
  });
});
