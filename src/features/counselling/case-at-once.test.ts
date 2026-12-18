// Sample NIMs of this file: 9986330300 to 9986330399.
import { describe, expect, it } from "vitest";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { stillScheduled } from "./case-words";
import { changeCase } from "./change-case";
import { registerCounselling } from "./register-counselling";
import { testCaseStatus } from "./test-cases";
import { addTestPeople } from "./test-consents";
import { addTestSchedule, TEST_SRQ } from "./test-schedules";

/*
 * Two presses at the same moment need two connections that both see the
 * saved rows. So these checks have a database of their own, dropped at
 * the end.
 */
const own = withOwnTestDatabase("case");

// Selasa 20 October 2026, 10:00 on campus.
const NOW = new Date("2026-10-20T03:00:00Z");

const SENT = {
  topic: "academic",
  day: "2026-10-21",
  hour: "10:00",
  way: "in_person",
  story: null,
  whatsapp: "081200000002",
  ...TEST_SRQ,
  consented: true,
};

async function addStudent(nim: string) {
  const people = await addTestPeople(own.db, `Prodi Uji Tutup ${nim}`, [nim]);
  const [student] = people.students;
  const [studentId] = people.studentIds;
  if (!student || !studentId) throw new Error("Student missing.");
  await addTestSchedule(own.db, {
    studentId,
    studentAccountId: student.id,
    status: "done",
    counsellorId: people.counsellor.id,
  });
  return { counsellor: people.counsellor, student, studentId };
}

describe("Tutup sesi while the student registers at the same moment", () => {
  it("leaves the counselling Open when the closing comes first", async () => {
    const { counsellor, student, studentId } = await addStudent("9986330301");

    const both = await own.atOnce(
      (db) => changeCase(db, counsellor, studentId, "closed", NOW),
      (db) => registerCounselling(db, student, SENT, NOW),
    );

    expect(both.sooner.kind).toBe("kept");
    expect(both.later.kind).toBe("kept");
    expect(await testCaseStatus(own.db, studentId)).toBe("open");
  });

  it("is refused when the registration comes first", async () => {
    const { counsellor, student, studentId } = await addStudent("9986330302");

    const both = await own.atOnce(
      (db) => registerCounselling(db, student, SENT, NOW),
      (db) => changeCase(db, counsellor, studentId, "closed", NOW),
    );

    expect(both.sooner.kind).toBe("kept");
    expect(both.later).toEqual({
      kind: "refused",
      error: stillScheduled("Mahasiswa Uji Konseling 1"),
    });
    expect(await testCaseStatus(own.db, studentId)).toBeNull();
  });
});
