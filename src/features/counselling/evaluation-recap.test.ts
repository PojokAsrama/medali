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

/** The running semester, of all Konselor. */
const ALL = { periodId: null, counsellorId: null };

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

interface Batch {
  /** The program of the students, its own for each batch. */
  program: string;
  /** The first two digits after 99867500 of the batch's NIMs. */
  from: number;
  /** Who records the sessions; the batch's own Konselor when none. */
  writer?: AccountForAccess;
}

const FIRST: Batch = { program: "Prodi Uji Rekap Evaluasi", from: 10 };

/** Each student evaluates one session of theirs, held on its day. */
async function evaluated(db: Database, days: string[], batch = FIRST) {
  const nims = days.map((_, place) => `99867500${batch.from + place}`);
  const people = await addConsentedPeople(db, batch.program, nims);
  for (const [place, day] of days.entries()) {
    const student = people.students[place];
    const studentId = people.studentIds[place];
    if (!student || !studentId) throw new Error("Student missing.");
    const sessionId = randomUUID();
    await writeSession(
      db,
      batch.writer ?? people.counsellor,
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

      const recap = await readEvaluationRecap(db, kepala, ALL, IN_ODD);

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
        { periodId: periods.even, counsellorId: null },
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
        { periodId: periods.odd, counsellorId: null },
        IN_ODD,
      );
      const even = await readEvaluationRecap(
        db,
        counsellor,
        { periodId: periods.even, counsellorId: null },
        IN_ODD,
      );

      expect(odd?.count).toBe(2);
      expect(even?.count).toBe(1);
    });
  });

  it("holds no student name, NIM or session day", async () => {
    await inTestDatabase(async (db) => {
      await addPeriods(db);
      const days = [IN_ODD, "7820-11-02", "7821-01-31"];
      const people = await evaluated(db, days);
      const kepala = await reader(db, "head_of_unit");

      const recap = await readEvaluationRecap(db, kepala, ALL, IN_ODD);
      const shown = JSON.stringify(recap);

      expect(recap?.count).toBe(3);
      for (const day of days) expect(shown).not.toContain(day);
      expect(shown).not.toContain("Mahasiswa Uji Konseling");
      expect(shown).not.toContain("998675");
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
        expect(await readEvaluationRecap(db, account, ALL, IN_ODD)).toBeNull();
      }
    });
  });
});

/** Konselor Ayu recorded 3 evaluated sessions of the odd semester, Budi 1. */
async function twoCounsellors(db: Database) {
  const ayu = await addTestActor(db, "Ayu Uji Rekap", ["counsellor"]);
  const budi = await addTestActor(db, "Budi Uji Rekap", ["counsellor"]);
  await evaluated(db, [IN_ODD, "7820-11-02", "7820-12-01"], {
    program: "Prodi Uji Rekap Ayu",
    from: 30,
    writer: ayu,
  });
  await evaluated(db, ["7820-11-03"], {
    program: "Prodi Uji Rekap Budi",
    from: 40,
    writer: budi,
  });
  return { ayu, budi };
}

describe("Rekap Evaluasi Konseling of one Konselor", () => {
  it("lets Kepala Unit pick any Konselor who recorded an evaluated session in the semester, by name", async () => {
    await inTestDatabase(async (db) => {
      await addPeriods(db);
      const { ayu, budi } = await twoCounsellors(db);
      const kepala = await reader(db, "head_of_unit");

      const all = await readEvaluationRecap(db, kepala, ALL, IN_ODD);
      const ofAyu = await readEvaluationRecap(
        db,
        kepala,
        { periodId: null, counsellorId: ayu.id },
        IN_ODD,
      );
      const ofBudi = await readEvaluationRecap(
        db,
        kepala,
        { periodId: null, counsellorId: budi.id },
        IN_ODD,
      );

      expect(all?.counsellors).toEqual([
        { id: ayu.id, name: "Ayu Uji Rekap" },
        { id: budi.id, name: "Budi Uji Rekap" },
      ]);
      expect(all?.counsellor).toBeNull();
      expect(all?.count).toBe(4);
      expect(ofAyu?.counsellor).toEqual({ id: ayu.id, name: "Ayu Uji Rekap" });
      expect(ofAyu?.count).toBe(3);
      expect(ofBudi?.count).toBe(1);
      expect(ofBudi?.shown).toBeNull();
    });
  });

  it("holds back the recap of one Konselor while the others have 1 or 2, so all less one shows no fewer than 3", async () => {
    await inTestDatabase(async (db) => {
      await addPeriods(db);
      const { ayu } = await twoCounsellors(db);
      const kepala = await reader(db, "head_of_unit");

      for (const account of [kepala, ayu]) {
        const ofAyu = await readEvaluationRecap(
          db,
          account,
          { periodId: null, counsellorId: ayu.id },
          IN_ODD,
        );
        expect(ofAyu?.count).toBe(3);
        expect(ofAyu?.shown).toBeNull();
      }
    });
  });

  it("shows the recap of one Konselor from 3 when the others have none or 3 and more", async () => {
    await inTestDatabase(async (db) => {
      await addPeriods(db);
      const { ayu, budi } = await twoCounsellors(db);
      const kepala = await reader(db, "head_of_unit");
      const one = { periodId: null, counsellorId: ayu.id };

      await evaluated(db, ["7820-11-04", "7820-11-05"], {
        program: "Prodi Uji Rekap Budi Lagi",
        from: 50,
        writer: budi,
      });
      const besideThree = await readEvaluationRecap(db, kepala, one, IN_ODD);
      const own = await readEvaluationRecap(db, ayu, one, IN_ODD);

      expect(besideThree?.shown?.suggestions).toHaveLength(3);
      expect(own?.shown?.suggestions).toHaveLength(3);
    });
  });

  it("lets Konselor pick only their own, as Saya sendiri, and only in a semester they have evaluations", async () => {
    await inTestDatabase(async (db) => {
      await addPeriods(db);
      const { ayu, budi } = await twoCounsellors(db);
      const fresh = await reader(db, "counsellor");

      const own = await readEvaluationRecap(
        db,
        ayu,
        { periodId: null, counsellorId: ayu.id },
        IN_ODD,
      );
      const ofFresh = await readEvaluationRecap(db, fresh, ALL, IN_ODD);

      expect(own?.counsellors).toEqual([{ id: ayu.id, name: "Saya sendiri" }]);
      expect(own?.counsellor).toEqual({ id: ayu.id, name: "Saya sendiri" });
      expect(own?.count).toBe(3);
      expect(JSON.stringify(own)).not.toContain(budi.id);
      expect(JSON.stringify(own)).not.toContain("Budi Uji Rekap");
      expect(ofFresh?.counsellors).toEqual([]);
    });
  });

  it("shows all Konselor when an address names another Konselor for a Konselor", async () => {
    await inTestDatabase(async (db) => {
      await addPeriods(db);
      const { ayu, budi } = await twoCounsellors(db);

      const asked = await readEvaluationRecap(
        db,
        ayu,
        { periodId: null, counsellorId: budi.id },
        IN_ODD,
      );

      expect(asked?.counsellor).toBeNull();
      expect(asked?.count).toBe(4);
    });
  });

  it("shows all Konselor when the Konselor picked has no evaluation in the semester picked", async () => {
    await inTestDatabase(async (db) => {
      const periods = await addPeriods(db);
      const { ayu } = await twoCounsellors(db);
      const kepala = await reader(db, "head_of_unit");

      const even = await readEvaluationRecap(
        db,
        kepala,
        { periodId: periods.even, counsellorId: ayu.id },
        IN_ODD,
      );

      expect(even?.counsellors).toEqual([]);
      expect(even?.counsellor).toBeNull();
    });
  });

  it("keeps the Konselor picked in another semester they have evaluations in", async () => {
    await inTestDatabase(async (db) => {
      const periods = await addPeriods(db);
      const { ayu } = await twoCounsellors(db);
      await evaluated(db, ["7821-03-01"], {
        program: "Prodi Uji Rekap Ayu Genap",
        from: 60,
        writer: ayu,
      });
      const kepala = await reader(db, "head_of_unit");

      const even = await readEvaluationRecap(
        db,
        kepala,
        { periodId: periods.even, counsellorId: ayu.id },
        IN_ODD,
      );

      expect(even?.counsellors).toEqual([
        { id: ayu.id, name: "Ayu Uji Rekap" },
      ]);
      expect(even?.counsellor?.id).toBe(ayu.id);
      expect(even?.count).toBe(1);
    });
  });

  it("keeps the recap of a Konselor who no longer holds the role", async () => {
    await inTestDatabase(async (db) => {
      await addPeriods(db);
      const { budi } = await twoCounsellors(db);
      const kepala = await reader(db, "head_of_unit");

      const recap = await readEvaluationRecap(
        db,
        kepala,
        { periodId: null, counsellorId: budi.id },
        IN_ODD,
      );

      // The test accounts hold no stored role: the list goes by sessions.
      expect(recap?.counsellor?.id).toBe(budi.id);
    });
  });
});
