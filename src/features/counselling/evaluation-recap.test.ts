// Sample Tahun akademik of this file: 7820 to 7820.
// Sample NIMs of this file: 9986750000 to 9986750099.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import { ROLE_IDS } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { academicPeriods } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readEvaluationRecap } from "./evaluation-recap";
import { sendEvaluation } from "./send-evaluation";
import { addTestActor } from "./test-consents";
import { addConsentedPeople, TEST_SESSION } from "./test-sessions";
import { writeSession } from "./write-session";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 10 August 7821, after both semesters of 7820/7821.
const NOW = new Date("7821-08-10T03:00:00Z");
const IN_ODD = "7820-10-01";

async function addPeriods(db: Database) {
  const [odd, even] = await db
    .insert(academicPeriods)
    .values([
      {
        startYear: 7820,
        term: "odd",
        startsOn: "7820-08-01",
        endsOn: "7821-01-31",
      },
      {
        startYear: 7820,
        term: "even",
        startsOn: "7821-02-01",
        endsOn: "7821-07-31",
      },
    ])
    .returning({ id: academicPeriods.id });
  if (!odd || !even) throw new Error("The periods were not added.");
  return { odd: odd.id, even: even.id };
}

/** Each student evaluates one session of theirs, held on its day. */
async function evaluated(db: Database, days: string[]) {
  const nims = days.map((_, place) => `99867500${10 + place}`);
  const people = await addConsentedPeople(db, "Prodi Uji Rekap Evaluasi", nims);
  for (const [place, day] of days.entries()) {
    const student = people.students[place];
    const studentId = people.studentIds[place];
    if (!student || !studentId) throw new Error("Student missing.");
    const sessionId = randomUUID();
    await writeSession(
      db,
      people.counsellor,
      { id: sessionId, studentId },
      { ...TEST_SESSION, day },
      NOW,
    );
    const sent = await sendEvaluation(
      db,
      student,
      {
        sessionId,
        scores: [place + 1, 4, 4, 4, 4, 4, 4, 4, 4],
        suggestion: `Saran uji ${place + 1}.`,
      },
      NOW,
    );
    if (!sent.ok) throw new Error(sent.error);
  }
  return people;
}

function reader(db: Database, role: "head_of_unit" | "counsellor") {
  return addTestActor(db, `Pembaca Rekap Uji ${role}`, [role]);
}

describe("Rekap Evaluasi Konseling", () => {
  it("shows the running semester first, with the evaluations of the sessions held in it", async () => {
    await inTestDatabase(async (db) => {
      const periods = await addPeriods(db);
      await evaluated(db, [IN_ODD, "7820-11-02", "7821-01-31", "7821-02-01"]);
      const kepala = await reader(db, "head_of_unit");

      const recap = await readEvaluationRecap(db, kepala, null, IN_ODD);

      expect(recap?.semester).toEqual({
        id: periods.odd,
        title: "Ganjil 7820/7821",
      });
      expect(recap?.semesters).toEqual(
        expect.arrayContaining([
          { id: periods.odd, title: "Ganjil 7820/7821" },
          { id: periods.even, title: "Genap 7820/7821" },
        ]),
      );
      expect(recap?.count).toBe(3);
      expect(recap?.shown?.statements[0]).toEqual({
        average: 2,
        counts: [1, 1, 1, 0, 0],
      });
      expect(recap?.shown?.suggestions).toEqual([
        "Saran uji 1.",
        "Saran uji 2.",
        "Saran uji 3.",
      ]);
    });
  });

  it("shows another semester picked, with only its count while it has fewer than 3", async () => {
    await inTestDatabase(async (db) => {
      const periods = await addPeriods(db);
      await evaluated(db, [IN_ODD, "7820-11-02", "7821-01-31", "7821-02-01"]);
      const counsellor = await reader(db, "counsellor");

      const recap = await readEvaluationRecap(
        db,
        counsellor,
        periods.even,
        IN_ODD,
      );

      expect(recap?.semester?.id).toBe(periods.even);
      expect(recap?.count).toBe(1);
      expect(recap?.shown).toBeNull();
    });
  });

  it("counts a session held between two semesters in the one that ended last", async () => {
    await inTestDatabase(async (db) => {
      const periods = await addPeriods(db);
      await db
        .update(academicPeriods)
        .set({ startsOn: "7821-02-15" })
        .where(eq(academicPeriods.id, periods.even));
      await evaluated(db, [IN_ODD, "7821-02-05", "7821-02-15"]);
      const counsellor = await reader(db, "counsellor");

      const odd = await readEvaluationRecap(
        db,
        counsellor,
        periods.odd,
        IN_ODD,
      );
      const even = await readEvaluationRecap(
        db,
        counsellor,
        periods.even,
        IN_ODD,
      );

      expect(odd?.count).toBe(2);
      expect(even?.count).toBe(1);
    });
  });

  it("holds no name, NIM, session day or Konselor name", async () => {
    await inTestDatabase(async (db) => {
      await addPeriods(db);
      const days = [IN_ODD, "7820-11-02", "7821-01-31"];
      const people = await evaluated(db, days);
      const kepala = await reader(db, "head_of_unit");

      const recap = await readEvaluationRecap(db, kepala, null, IN_ODD);
      const shown = JSON.stringify(recap);

      expect(recap?.count).toBe(3);
      for (const day of days) expect(shown).not.toContain(day);
      expect(shown).not.toContain("Mahasiswa Uji Konseling");
      expect(shown).not.toContain("998675");
      expect(shown).not.toContain("Konselor Uji");
      for (const id of people.studentIds) expect(shown).not.toContain(id);
    });
  });

  it("is refused to every role but Kepala Unit and Konselor, Mahasiswa among them", async () => {
    await inTestDatabase(async (db) => {
      await addPeriods(db);
      const others = ROLE_IDS.filter(
        (role) => role !== "head_of_unit" && role !== "counsellor",
      );
      expect(others).toContain("student");

      for (const role of others) {
        const account: AccountForAccess = {
          id: randomUUID(),
          roles: [role],
          studyProgramId: null,
          studentId: null,
        };
        expect(await readEvaluationRecap(db, account, null, IN_ODD)).toBeNull();
      }
    });
  });
});
