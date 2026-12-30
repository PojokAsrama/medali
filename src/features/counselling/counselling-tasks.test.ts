// Sample NIMs of this file: 9986992000 to 9986992099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { ROLE_IDS } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { accountRoles, counsellingSchedules } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readScheduleTasks } from "./counselling-tasks";
import { type ScheduleTask, TASKS_SHOWN } from "./counselling-tasks-view";
import { addTestActor, addTestPeople } from "./test-consents";
import { addTestAssignment, addTestSchedule } from "./test-schedules";

const inTestDatabase = withTestDatabase();

// 10:30 on campus on Selasa 20 October 2026.
const NOW = new Date("2026-10-20T03:30:00Z");

/** Konselor with their role kept, another one, and `amount` students. */
async function setUp(db: Database, amount: number) {
  // Only the requests of the check are counted.
  await db.delete(counsellingSchedules);
  const nims = Array.from(
    { length: amount },
    (_, place) => `99869920${10 + place}`,
  );
  const people = await addTestPeople(db, "Prodi Uji Tugas Konselor", nims);
  const other = await addTestActor(db, "Konselor Uji Lain", ["counsellor"]);
  for (const { id } of [people.counsellor, other]) {
    await db.insert(accountRoles).values({ accountId: id, role: "counsellor" });
  }
  const student = (place: number) => {
    const found = people.students[place];
    if (!found?.studentId) throw new Error("Student missing.");
    return { studentId: found.studentId, studentAccountId: found.id };
  };
  return { me: people.counsellor, other, student };
}

function idsOf(part: { rows: ScheduleTask[] } | undefined): string[] {
  return part?.rows.map((row) => row.id) ?? [];
}

describe("the requests that wait on Tugas Saya", () => {
  it("lists Minta jadwal ulang, Menunggu jadwal and Diajukan, and nothing confidential", async () => {
    await inTestDatabase(async (db) => {
      const { me, student } = await setUp(db, 6);
      const submitted = await addTestSchedule(db, {
        ...student(0),
        story: "Cerita uji.",
      });
      const awaiting = await addTestAssignment(db, {
        studentId: student(1).studentId,
        senderId: me.id,
      });
      const asked = await addTestAssignment(db, {
        studentId: student(2).studentId,
        senderId: me.id,
        status: "reschedule_asked",
        counsellorId: me.id,
      });
      await addTestSchedule(db, {
        ...student(3),
        status: "proposed",
        counsellorId: me.id,
      });
      await addTestSchedule(db, {
        ...student(4),
        status: "cancelled",
        counsellorId: me.id,
      });
      await addTestSchedule(db, {
        ...student(5),
        status: "done",
        counsellorId: me.id,
      });

      const tasks = await readScheduleTasks(db, me, NOW);

      expect(idsOf(tasks?.toSchedule)).toEqual([asked, awaiting, submitted]);
      expect(tasks?.toSchedule.matching).toBe(3);
      expect(tasks?.toSchedule.rows[2]).toEqual({
        id: submitted,
        name: "Mahasiswa Uji Konseling 1",
        nim: "9986992010",
        kind: "voluntary",
        status: "submitted",
        day: "2026-10-21",
        hour: "10:00",
      });
      expect(JSON.stringify(tasks)).not.toContain("Cerita uji.");
    });
  });

  it("leaves out a request for another Konselor, until that one loses the role", async () => {
    await inTestDatabase(async (db) => {
      const { me, other, student } = await setUp(db, 2);
      const mine = await addTestSchedule(db, student(0));
      const theirs = await addTestSchedule(db, student(1));
      const choose = (id: string, chosenCounsellorId: string) =>
        db
          .update(counsellingSchedules)
          .set({ chosenCounsellorId })
          .where(eq(counsellingSchedules.id, id));
      await choose(mine, me.id);
      await choose(theirs, other.id);

      const before = await readScheduleTasks(db, me, NOW);
      expect(idsOf(before?.toSchedule)).toEqual([mine]);
      expect(before?.toSchedule.matching).toBe(1);

      await db.delete(accountRoles).where(eq(accountRoles.accountId, other.id));
      const after = await readScheduleTasks(db, me, NOW);
      expect(after?.toSchedule.matching).toBe(2);
    });
  });

  it("shows at most 10 rows and counts them all", async () => {
    await inTestDatabase(async (db) => {
      const { me, student } = await setUp(db, TASKS_SHOWN + 2);
      for (let place = 0; place < TASKS_SHOWN + 2; place += 1) {
        await addTestSchedule(db, student(place));
      }
      const tasks = await readScheduleTasks(db, me, NOW);
      expect(tasks?.toSchedule.rows).toHaveLength(TASKS_SHOWN);
      expect(tasks?.toSchedule.matching).toBe(TASKS_SHOWN + 2);
    });
  });
});

describe("the sessions of the reader on Tugas Saya", () => {
  it("splits them at the present time, up to 7 days ahead, without those of a colleague", async () => {
    await inTestDatabase(async (db) => {
      const { me, other, student } = await setUp(db, 7);
      const add = async (
        place: number,
        day: string,
        hour: "10:00" | "13:00",
        counsellorId = me.id,
      ) => {
        const id = await addTestSchedule(db, {
          ...student(place),
          status: "scheduled",
          day,
          counsellorId,
        });
        await db
          .update(counsellingSchedules)
          .set({ hour })
          .where(eq(counsellingSchedules.id, id));
        return id;
      };
      const begunToday = await add(0, "2026-10-20", "10:00");
      const yesterday = await add(1, "2026-10-19", "13:00");
      const lastDay = await add(2, "2026-10-27", "10:00");
      const laterToday = await add(3, "2026-10-20", "13:00");
      await add(4, "2026-10-28", "10:00");
      await add(5, "2026-10-19", "10:00", other.id);
      await add(6, "2026-10-21", "10:00", other.id);

      const tasks = await readScheduleTasks(db, me, NOW);

      expect(idsOf(tasks?.toClose)).toEqual([yesterday, begunToday]);
      expect(idsOf(tasks?.upcoming)).toEqual([laterToday, lastDay]);
      expect(tasks?.toClose.matching).toBe(2);
      expect(tasks?.upcoming.matching).toBe(2);

      await db
        .update(counsellingSchedules)
        .set({ status: "done" })
        .where(eq(counsellingSchedules.id, yesterday));
      const after = await readScheduleTasks(db, me, NOW);
      expect(idsOf(after?.toClose)).toEqual([begunToday]);
    });
  });
});

describe("who reads Tugas Saya", () => {
  it("gives every role but Konselor nothing", async () => {
    await inTestDatabase(async (db) => {
      const { me } = await setUp(db, 0);
      for (const role of ROLE_IDS.filter((each) => each !== "counsellor")) {
        const tasks = await readScheduleTasks(
          db,
          { ...me, roles: [role] },
          NOW,
        );
        expect(tasks, role).toBeNull();
      }
    });
  });
});
