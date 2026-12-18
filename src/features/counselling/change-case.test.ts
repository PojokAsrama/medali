// Sample NIMs of this file: 9986330200 to 9986330299.
import { asc, eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { counsellingCaseChanges, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { ScheduleStatus } from "@/mental-health/schedule-ids";
import {
  CASE_CHANGED_SINCE,
  CASE_NOT_ALLOWED,
  stillScheduled,
} from "./case-words";
import { changeCase, reopenForSchedule } from "./change-case";
import { STUDENT_NOT_FOUND } from "./consent-words";
import { registerCounselling } from "./register-counselling";
import { testCaseStatus } from "./test-cases";
import { addTestActor, addTestPeople } from "./test-consents";
import { addTestAssignment, addTestSchedule, TEST_SRQ } from "./test-schedules";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on Rabu 21 October 2026.
const NOW = new Date("2026-10-21T03:00:00Z");
const LATER = new Date("2026-10-22T03:00:00Z");

async function addStudent(db: Database, status: ScheduleStatus = "done") {
  const people = await addTestPeople(db, "Prodi Uji Status Konseling", [
    "9986330201",
    "9986330202",
  ]);
  const [studentId, unlisted] = people.studentIds;
  const [account] = people.students;
  if (!studentId || !unlisted || !account) {
    throw new Error("The students were not added.");
  }
  await addTestSchedule(db, {
    studentId,
    studentAccountId: account.id,
    status,
    counsellorId: people.counsellor.id,
  });
  return { counsellor: people.counsellor, account, studentId, unlisted };
}

function logOf(db: Database) {
  return db
    .select({
      by: counsellingCaseChanges.changedBy,
      at: counsellingCaseChanges.changedAt,
      before: counsellingCaseChanges.statusBefore,
      after: counsellingCaseChanges.statusAfter,
    })
    .from(counsellingCaseChanges)
    .orderBy(asc(counsellingCaseChanges.changedAt));
}

describe("Tutup sesi and Buka kembali", () => {
  it("close and reopen a student's counselling, each with who, when and the status before and after", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor, studentId } = await addStudent(db);

      const closed = await changeCase(db, counsellor, studentId, "closed", NOW);
      expect(closed.kind).toBe("kept");
      expect(await testCaseStatus(db, studentId)).toBe("closed");

      const open = await changeCase(db, counsellor, studentId, "open", LATER);
      expect(open.kind).toBe("kept");
      expect(await testCaseStatus(db, studentId)).toBe("open");

      expect(await logOf(db)).toEqual([
        { by: counsellor.id, at: NOW, before: "open", after: "closed" },
        { by: counsellor.id, at: LATER, before: "closed", after: "open" },
      ]);
    });
  });

  it.each<ScheduleStatus>(["submitted", "proposed", "scheduled"])(
    "refuses to close while a schedule is %s",
    async (status) => {
      await inTestDatabase(async (db) => {
        const { counsellor, studentId } = await addStudent(db, status);

        const outcome = await changeCase(
          db,
          counsellor,
          studentId,
          "closed",
          NOW,
        );

        expect(outcome).toEqual({
          kind: "refused",
          error: stillScheduled("Mahasiswa Uji Konseling 1"),
        });
        expect(await testCaseStatus(db, studentId)).toBeNull();
        expect(await logOf(db)).toEqual([]);
      });
    },
  );

  it.each<ScheduleStatus>(["awaiting", "reschedule_asked"])(
    "refuses to close while a Penugasan is %s",
    async (status) => {
      await inTestDatabase(async (db) => {
        const { counsellor, studentId } = await addStudent(db);
        await addTestAssignment(db, {
          studentId,
          senderId: counsellor.id,
          counsellorId: counsellor.id,
          status,
        });

        const outcome = await changeCase(
          db,
          counsellor,
          studentId,
          "closed",
          NOW,
        );

        expect(outcome.kind).toBe("refused");
        expect(await logOf(db)).toEqual([]);
      });
    },
  );

  it("refuse a status a colleague gave first, with no second log line", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor, studentId } = await addStudent(db);
      const changed = { kind: "refused", error: CASE_CHANGED_SINCE };

      expect(await changeCase(db, counsellor, studentId, "open", NOW)).toEqual(
        changed,
      );
      await changeCase(db, counsellor, studentId, "closed", NOW);
      expect(
        await changeCase(db, counsellor, studentId, "closed", LATER),
      ).toEqual(changed);
      expect(await logOf(db)).toHaveLength(1);
    });
  });

  it("refuse a student the list does not show, a removed one, the account's own, and what is no id", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor, studentId, unlisted } = await addStudent(db);
      const notFound = { kind: "refused", error: STUDENT_NOT_FOUND };
      const own = { ...counsellor, studentId };

      for (const sent of [unlisted, "bukan-id", null, { id: studentId }]) {
        expect(await changeCase(db, counsellor, sent, "closed", NOW)).toEqual(
          notFound,
        );
      }
      expect(await changeCase(db, own, studentId, "closed", NOW)).toEqual(
        notFound,
      );
      await db
        .update(students)
        .set({ deletedAt: NOW })
        .where(eq(students.id, studentId));
      expect(
        await changeCase(db, counsellor, studentId, "closed", NOW),
      ).toEqual(notFound);
      expect(await logOf(db)).toEqual([]);
    });
  });

  it.each<RoleId>([
    "student",
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
    "discipline_officer",
    "assessor",
  ])("are refused for %s", async (role) => {
    await inTestDatabase(async (db) => {
      const { studentId } = await addStudent(db);
      const other = await addTestActor(db, "Akun Uji Lain", [role]);

      for (const status of ["closed", "open"] as const) {
        expect(await changeCase(db, other, studentId, status, NOW)).toEqual({
          kind: "refused",
          error: CASE_NOT_ALLOWED,
        });
      }
      expect(await logOf(db)).toEqual([]);
    });
  });
});

describe("a Closed counselling", () => {
  it("is Open again once the student registers, logged as their change", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor, account, studentId } = await addStudent(db);
      await changeCase(db, counsellor, studentId, "closed", NOW);

      const outcome = await registerCounselling(
        db,
        account,
        {
          topic: "academic",
          day: "2026-10-26",
          hour: "10:00",
          way: "in_person",
          story: "",
          whatsapp: "081200000201",
          ...TEST_SRQ,
          consented: true,
        },
        LATER,
      );

      expect(outcome.kind).toBe("kept");
      expect(await testCaseStatus(db, studentId)).toBe("open");
      expect((await logOf(db)).at(-1)).toEqual({
        by: account.id,
        at: LATER,
        before: "closed",
        after: "open",
      });
    });
  });

  it("stays as it is, with no log line, when it was Open already", async () => {
    await inTestDatabase(async (db) => {
      const { account, studentId } = await addStudent(db);

      await reopenForSchedule(db, account.id, studentId, NOW);

      expect(await logOf(db)).toEqual([]);
    });
  });
});

describe("the log of counselling statuses", () => {
  it.each([
    ["changed", sql`update counselling_case_changes set status_after = 'open'`],
    ["deleted", sql`delete from counselling_case_changes`],
    ["emptied", sql`truncate counselling_case_changes`],
  ])("cannot be %s", async (_, statement) => {
    await inTestDatabase(async (db) => {
      const { counsellor, studentId } = await addStudent(db);
      await changeCase(db, counsellor, studentId, "closed", NOW);

      await expect(db.execute(statement)).rejects.toThrow();
    });
  });
});
