// Sample NIMs of this file: 9986994000 to 9986994099.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import { ROLE_IDS } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { counsellingSchedules, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { ScheduleStatus } from "@/mental-health/schedule-ids";
import { readCalendarCard, readMonthCalendar } from "./month-calendar";
import { addTestPeople } from "./test-consents";
import { addTestAssignment, addTestSchedule } from "./test-schedules";

const inTestDatabase = withTestDatabase();

const TODAY = "2026-12-22";

/** One student for each request, in its status, day and hour. */
async function setUp(
  db: Database,
  requests: { status: ScheduleStatus; day: string; hour?: "08:30" | "14:30" }[],
) {
  const nims = requests.map((_, place) => `99869940${10 + place}`);
  const people = await addTestPeople(db, "Prodi Uji Kalender", nims);
  const ids: string[] = [];
  for (const [place, request] of requests.entries()) {
    const student = people.students[place];
    if (!student?.studentId) throw new Error("Student missing.");
    const id = await addTestSchedule(db, {
      studentId: student.studentId,
      studentAccountId: student.id,
      status: request.status,
      day: request.day,
      counsellorId:
        request.status === "submitted" ? null : people.counsellor.id,
    });
    if (request.hour) {
      await db
        .update(counsellingSchedules)
        .set({ hour: request.hour })
        .where(eq(counsellingSchedules.id, id));
    }
    ids.push(id);
  }
  return { people, ids };
}

describe("readMonthCalendar", () => {
  it("shows the running month with the requests that wait or are agreed, by day and hour", async () => {
    await inTestDatabase(async (db) => {
      const { people, ids } = await setUp(db, [
        { status: "scheduled", day: "2026-12-23", hour: "14:30" },
        { status: "submitted", day: "2026-12-23", hour: "08:30" },
        { status: "proposed", day: "2026-12-01" },
        { status: "scheduled", day: "2026-12-31" },
      ]);

      const calendar = await readMonthCalendar(
        db,
        people.counsellor,
        null,
        TODAY,
      );

      expect(calendar?.month).toBe("2026-12");
      expect(calendar?.today).toBe(TODAY);
      const mine = calendar?.marks.filter((mark) => ids.includes(mark.id));
      expect(mine).toEqual([
        {
          id: ids[2],
          day: "2026-12-01",
          hour: "10:00",
          name: "Mahasiswa Uji Konseling 3",
          status: "proposed",
        },
        {
          id: ids[1],
          day: "2026-12-23",
          hour: "08:30",
          name: "Mahasiswa Uji Konseling 2",
          status: "submitted",
        },
        {
          id: ids[0],
          day: "2026-12-23",
          hour: "14:30",
          name: "Mahasiswa Uji Konseling 1",
          status: "scheduled",
        },
        {
          id: ids[3],
          day: "2026-12-31",
          hour: "10:00",
          name: "Mahasiswa Uji Konseling 4",
          status: "scheduled",
        },
      ]);
    });
  });

  it("leaves out Selesai, Tidak hadir, Dibatalkan, and days of other months", async () => {
    await inTestDatabase(async (db) => {
      const { people, ids } = await setUp(db, [
        { status: "done", day: "2026-12-02" },
        { status: "missed", day: "2026-12-03" },
        { status: "cancelled", day: "2026-12-04" },
        { status: "scheduled", day: "2026-11-30" },
        { status: "submitted", day: "2027-01-01" },
      ]);

      const calendar = await readMonthCalendar(
        db,
        people.counsellor,
        null,
        TODAY,
      );

      expect(calendar?.marks.filter((mark) => ids.includes(mark.id))).toEqual(
        [],
      );
    });
  });

  it("shows another month asked for, and the running month for what is not a month", async () => {
    await inTestDatabase(async (db) => {
      const { people, ids } = await setUp(db, [
        { status: "scheduled", day: "2027-01-04" },
      ]);

      const january = await readMonthCalendar(
        db,
        people.counsellor,
        "2027-01",
        TODAY,
      );
      const wrong = await readMonthCalendar(
        db,
        people.counsellor,
        "2027-13",
        TODAY,
      );

      expect(january?.month).toBe("2027-01");
      expect(january?.marks.map((mark) => mark.id)).toContain(ids[0]);
      expect(wrong?.month).toBe("2026-12");
    });
  });

  it("shows Minta jadwal ulang, and assignments once they have a time", async () => {
    await inTestDatabase(async (db) => {
      const { people } = await setUp(db, [
        { status: "scheduled", day: "2026-12-10" },
      ]);
      const [student, other] = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.name, "Mahasiswa Uji Konseling 1"));
      if (!student || other) throw new Error("One student expected.");
      const asked = await addTestAssignment(db, {
        studentId: student.id,
        senderId: people.counsellor.id,
        status: "reschedule_asked",
        day: "2026-12-11",
        counsellorId: people.counsellor.id,
      });
      const waiting = await addTestAssignment(db, {
        studentId: student.id,
        senderId: people.counsellor.id,
        status: "awaiting",
        day: null,
      });

      const calendar = await readMonthCalendar(
        db,
        people.counsellor,
        null,
        TODAY,
      );
      const ids = calendar?.marks.map((mark) => mark.id);

      expect(ids).toContain(asked);
      expect(ids).not.toContain(waiting);
    });
  });

  it("is refused to every role but Konselor, Kepala Unit among them", async () => {
    await inTestDatabase(async (db) => {
      const others = ROLE_IDS.filter((role) => role !== "counsellor");
      expect(others).toContain("head_of_unit");

      for (const role of others) {
        const account: AccountForAccess = {
          id: randomUUID(),
          roles: [role],
          studyProgramId: null,
          studentId: null,
        };
        expect(await readMonthCalendar(db, account, null, TODAY)).toBeNull();
      }
    });
  });

  it("is shown to an account holding Konselor beside another role", async () => {
    await inTestDatabase(async (db) => {
      const account: AccountForAccess = {
        id: randomUUID(),
        roles: ["upk_staff", "counsellor"],
        studyProgramId: null,
        studentId: null,
      };

      expect(await readMonthCalendar(db, account, null, TODAY)).not.toBeNull();
    });
  });
});

describe("readCalendarCard", () => {
  it("gives Konselor the card of the request a mark asks for", async () => {
    await inTestDatabase(async (db) => {
      const { people, ids } = await setUp(db, [
        { status: "scheduled", day: "2026-12-10" },
      ]);

      const card = await readCalendarCard(db, people.counsellor, ids[0] ?? "");

      expect(card?.id).toBe(ids[0]);
      expect(card?.name).toBe("Mahasiswa Uji Konseling 1");
    });
  });

  it("gives nothing to a role without the calendar, Kepala Unit among them, for a real request", async () => {
    await inTestDatabase(async (db) => {
      const { ids } = await setUp(db, [
        { status: "scheduled", day: "2026-12-10" },
      ]);

      for (const role of ROLE_IDS.filter((each) => each !== "counsellor")) {
        const account: AccountForAccess = {
          id: randomUUID(),
          roles: [role],
          studyProgramId: null,
          studentId: null,
        };
        expect(await readCalendarCard(db, account, ids[0] ?? "")).toBeNull();
      }
    });
  });

  it("gives nothing for an id that is none, one not found, or none asked", async () => {
    await inTestDatabase(async (db) => {
      const { people } = await setUp(db, [
        { status: "scheduled", day: "2026-12-10" },
      ]);

      for (const asked of ["bukan-id", randomUUID(), null]) {
        expect(await readCalendarCard(db, people.counsellor, asked)).toBeNull();
      }
    });
  });
});
