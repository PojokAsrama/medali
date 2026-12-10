// Sample Tahun akademik of this file: those of the app's sample data.
import { asc, eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { campusDay } from "@/academic-periods/campus-day";
import { studentSemester } from "@/academic-periods/student-semester";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { COMMANDER_DORMS } from "@/dorms/floor-commanders";
import { readLivedInRoom } from "@/features/dorm/own-room";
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
import { sampleWaitingSeniors } from "./sample-new-intake";
import {
  academicPeriodChanges,
  academicPeriods,
  accountRoles,
  accounts,
  dormCompanions,
  dormRoomPlaces,
  dormRooms,
  ppksActivities,
  roleChanges,
  students,
} from "./schema";
import { fillWithSampleData } from "./seed";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

/** The students added for the running period: first years and a few older. */
function newStudentsOfToday() {
  const [running] = samplePeriods(campusDay());
  if (!running) throw new Error("There are no sample periods.");
  return [
    ...sampleFirstYears(running.startYear),
    ...sampleWaitingSeniors(running.startYear),
  ];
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
  it("adds every sample student, those in their first year today and a few older who wait for a group, and rooms on a few floors of each dorm with some of its residents placed", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const added = await db.select({ nim: students.nim }).from(students);
      const sample = [...SAMPLE_STUDENTS, ...newStudentsOfToday()];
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

  it("gives every sample student the Semester and Tahapan of their angkatan in the running period, set today", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const today = campusDay();
      const [running] = samplePeriods(today);
      if (!running) throw new Error("There are no sample periods.");
      const added = await db.select().from(students);
      for (const student of added) {
        const semester = studentSemester(student.cohortYear, running);
        expect(student).toMatchObject({
          semester,
          stage: Math.ceil(semester / 2),
          semesterInStage: semester % 2 === 1 ? 1 : 2,
          semesterSetOn: today,
        });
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

  it("gives BAM - Kordum to one resident of each dorm with floor commanders, who lives in a room of that dorm, in the log as given by the sample Kepala Unit", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const held = await db
        .select({ accountId: accounts.id, studentId: accounts.studentId })
        .from(accountRoles)
        .innerJoin(accounts, eq(accounts.id, accountRoles.accountId))
        .where(eq(accountRoles.role, "bam_kordum"));
      const dorms: string[] = [];
      for (const { studentId } of held) {
        const room = await readLivedInRoom(db, studentId, campusDay());
        dorms.push(room?.dorm ?? "none");
      }
      expect(dorms.sort()).toEqual([...COMMANDER_DORMS].sort());

      const logged = await db
        .select({ after: roleChanges.rolesAfter, by: accounts.name })
        .from(roleChanges)
        .innerJoin(accounts, eq(accounts.id, roleChanges.changedBy))
        .where(
          inArray(
            roleChanges.accountId,
            held.map((one) => one.accountId),
          ),
        );
      const given = logged.filter((line) => line.after.includes("bam_kordum"));
      expect(given).toHaveLength(2);
      for (const line of given) {
        expect(line.after).toEqual(["student", "bam_kordum"]);
        expect(line.by).toBe(SAMPLE_ACCOUNTS[0]?.name);
      }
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

  it("marks every sample period as having moved the students on", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const periods = await db.select().from(academicPeriods);
      for (const period of periods) {
        expect(period.studentsMovedOnAt).not.toBeNull();
      }
    });
  });
});
