// Sample NIMs of this file: 9986332500 to 9986332599.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { may } from "@/auth/access";
import { ROLE_IDS, type RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { STUDENT_NOT_FOUND } from "./consent-words";
import { SCREENING_NOT_ALLOWED } from "./counselling-list-words";
import { openStudentScreening } from "./srq-20-read";
import { addTestActor, addTestPeople } from "./test-consents";
import { addTestAssignment, addTestSchedule } from "./test-schedules";

const inTestDatabase = withTestDatabase();

/** Ya to questions 2 and 17. */
const LATEST = "NYNNNNNNNNNNNNNNYNNN";

/**
 * Student 1 registered three times, each with a screening, the latest
 * made second; student 2 registered before the screening was asked and
 * has an assignment.
 */
async function withScreenings(db: Database) {
  const people = await addTestPeople(db, "Prodi Uji Skrining Konseling", [
    "9986332501",
    "9986332502",
  ]);
  const [one, two] = people.studentIds;
  const [oneAccount, twoAccount] = people.students;
  if (!one || !two || !oneAccount || !twoAccount) {
    throw new Error("The students were not added.");
  }
  const own = { studentId: one, studentAccountId: oneAccount.id };
  await addTestSchedule(db, {
    ...own,
    status: "cancelled",
    srqAnswers: "Y".repeat(20),
    srqNote: "Keterangan pertama.",
    at: new Date("2026-10-13T03:00:00Z"),
  });
  await addTestSchedule(db, {
    ...own,
    srqAnswers: LATEST,
    srqNote: "Keterangan terbaru.",
    at: new Date("2026-10-15T03:00:00Z"),
  });
  await addTestSchedule(db, {
    ...own,
    status: "cancelled",
    srqAnswers: "N".repeat(20),
    srqNote: "Keterangan kedua.",
    at: new Date("2026-10-14T03:00:00Z"),
  });
  await addTestSchedule(db, {
    studentId: two,
    studentAccountId: twoAccount.id,
  });
  const sender = await addTestActor(db, "Pembina Uji Skrining", [
    "discipline_officer",
  ]);
  await addTestAssignment(db, { studentId: two, senderId: sender.id });
  return { ...people, one, two };
}

describe("the screening of Buka", () => {
  it("gives Konselor the 20 answers and the Keterangan of the latest registration that has them", async () => {
    await inTestDatabase(async (db) => {
      const people = await withScreenings(db);

      const opened = await openStudentScreening(
        db,
        people.counsellor,
        people.one,
      );

      const answers = Array.from(
        { length: 20 },
        (_, index) => index === 1 || index === 16,
      );
      expect(opened).toEqual({
        ok: true,
        value: { answers, note: "Keterangan terbaru." },
      });
    });
  });

  it("gives no screening for a student who never sent one", async () => {
    await inTestDatabase(async (db) => {
      const people = await withScreenings(db);

      expect(
        await openStudentScreening(db, people.counsellor, people.two),
      ).toEqual({ ok: true, value: null });
    });
  });

  it("refuses a student not found or removed, and what is not an id", async () => {
    await inTestDatabase(async (db) => {
      const people = await withScreenings(db);
      await db
        .update(students)
        .set({ deletedAt: new Date() })
        .where(eq(students.id, people.one));

      for (const sent of [people.one, randomUUID(), "x", 7]) {
        expect(await openStudentScreening(db, people.counsellor, sent)).toEqual(
          { ok: false, error: STUDENT_NOT_FOUND },
        );
      }
    });
  });
});

/** Every role without the right to "Daftar mahasiswa". */
const REFUSED: [RoleId][] = ROLE_IDS.filter(
  (role) => !may([role], "view_counselling_students"),
).map((role) => [role]);

describe("a hand-made request for the screening of Buka", () => {
  it.each(REFUSED)(
    "is refused for %s, with no answer, score or Keterangan given back",
    async (role) => {
      await inTestDatabase(async (db) => {
        const people = await withScreenings(db);
        // The student asks for their own screening, with their own account.
        const [own] = people.students;
        const other =
          role === "student" && own
            ? own
            : await addTestActor(db, "Akun Uji Lain", [role]);

        expect(await openStudentScreening(db, other, people.one)).toEqual({
          ok: false,
          error: SCREENING_NOT_ALLOWED,
        });
      });
    },
  );
});
