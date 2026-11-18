// Sample Tahun akademik of this file: 3260 to 3260.
// Sample NIMs of this file: 9986020000 to 9986020099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { may } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  characterAssessments,
  coachingStatusChanges,
  coachingStatuses,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestPenaltyOf,
  addTestRecorder,
  TEST_DESCRIPTION,
} from "@/discipline-penalties/test-penalties";
import { addTestStudent } from "@/dorms/test-records";
import type { SentAssessment } from "./assessment-input";
import {
  ASSESSMENT_ALREADY_SENT,
  INVALID_SCORES,
  NO_PERIOD,
  NOT_ALLOWED_TO_ASSESS,
  NOTE_TOO_LONG,
  OVER_LIMIT,
  STUDENT_NOT_FOUND,
  UNKNOWN_SOURCE,
} from "./assessment-messages";
import {
  readAssessmentPick,
  searchAssessmentStudents,
} from "./assessment-picks";
import { saveAssessment } from "./save-assessment";
import {
  addTestActor,
  addTestPeriod,
  addTestStudents,
} from "./test-assessments";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October 3260.
const MOMENT = new Date("3260-10-12T03:00:00Z");
// The day before the period starts.
const BEFORE_PERIOD = new Date("3260-07-31T03:00:00Z");

function sentFor(studentId: string): SentAssessment {
  return {
    studentId,
    scores: { M: "80", E: "78", D: "84", A: "72", L: "82", I: "86" },
    source: "medali_instrument",
    note: "Kenaikan pada Disiplin.",
  };
}

async function addRecords(db: Database) {
  const periodId = await addTestPeriod(db, 3260);
  const { programId, studentIds } = await addTestStudents(
    db,
    "Prodi Uji Simpan Asesmen",
    3260,
    ["9986020001"],
  );
  const [ani] = studentIds;
  if (!ani) throw new Error("Student missing.");
  const penilai = await addTestActor(db, "Penilai Uji Simpan", ["assessor"]);
  return { periodId, programId, ani, penilai };
}

async function keptOf(db: Database, studentId: string) {
  return db
    .select()
    .from(characterAssessments)
    .where(eq(characterAssessments.studentId, studentId));
}

describe("saveAssessment", () => {
  it("keeps the six scores, the source and the note, with who, when and the running period, and gives the student's name", async () => {
    await inTestDatabase(async (db) => {
      const { periodId, ani, penilai } = await addRecords(db);
      const id = crypto.randomUUID();

      const saved = await saveAssessment(db, penilai, id, sentFor(ani), MOMENT);

      expect(saved).toEqual({ ok: true, value: "Mahasiswa Uji Asesmen 1" });
      expect(await keptOf(db, ani)).toEqual([
        {
          id,
          studentId: ani,
          scoreM: 80,
          scoreE: 78,
          scoreD: 84,
          scoreA: 72,
          scoreL: 82,
          scoreI: 86,
          source: "medali_instrument",
          note: "Kenaikan pada Disiplin.",
          periodId,
          enteredBy: penilai.id,
          enteredAt: MOMENT,
          uploadId: null,
        },
      ]);
    });
  });

  it("puts a student it identifies for coaching again back at Teridentifikasi, logged as the work of who saved it", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);
      const kepala = await addTestActor(db, "Kepala Uji Simpan", [
        "head_of_unit",
      ]);
      await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        sentFor(ani),
        MOMENT,
      );
      await db.insert(coachingStatuses).values({
        studentId: ani,
        status: "monitoring",
        note: "Dipantau.",
        changedBy: kepala.id,
        changedAt: MOMENT,
      });
      const low = {
        ...sentFor(ani),
        scores: { M: "55", E: "58", D: "60", A: "57", L: "59", I: "61" },
      };

      const later = new Date(MOMENT.getTime() + 60 * 60 * 1000);
      await saveAssessment(db, penilai, crypto.randomUUID(), low, later);

      const [kept] = await db
        .select()
        .from(coachingStatuses)
        .where(eq(coachingStatuses.studentId, ani));
      expect(kept).toMatchObject({
        status: "identified",
        note: "",
        changedBy: penilai.id,
      });
      const lines = await db
        .select()
        .from(coachingStatusChanges)
        .where(eq(coachingStatusChanges.studentId, ani));
      expect(lines).toEqual([
        expect.objectContaining({
          statusBefore: "monitoring",
          noteBefore: "Dipantau.",
          statusAfter: "identified",
          changedBy: penilai.id,
        }),
      ]);
    });
  });

  it("lets Kepala Unit save one too, and keeps the earlier one as history", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);
      const kepala = await addTestActor(db, "Kepala Uji Simpan", [
        "head_of_unit",
      ]);

      await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        sentFor(ani),
        MOMENT,
      );
      const again = await saveAssessment(
        db,
        kepala,
        crypto.randomUUID(),
        sentFor(ani),
        MOMENT,
      );

      expect(again.ok).toBe(true);
      expect(await keptOf(db, ani)).toHaveLength(2);
    });
  });

  it.each([
    ["Pengasuh", "mentor"],
    ["Direktur", "director"],
    ["Ketua Program Studi", "head_of_program"],
    ["a student", "student"],
  ] as [string, RoleId][])(
    "refuses %s, who has not the right, and keeps nothing",
    async (_who, role) => {
      await inTestDatabase(async (db) => {
        const { programId, ani } = await addRecords(db);
        const actor = await addTestActor(db, "Akun Uji Tanpa Hak", [role], {
          studyProgramId: programId,
        });

        const saved = await saveAssessment(
          db,
          { ...actor, studentId: role === "student" ? ani : null },
          crypto.randomUUID(),
          sentFor(ani),
          MOMENT,
        );

        expect(saved).toEqual(NOT_ALLOWED_TO_ASSESS);
        expect(await keptOf(db, ani)).toEqual([]);
      });
    },
  );

  it.each([
    ["a score below 0", { D: "-1" }, INVALID_SCORES],
    ["a score above 100", { I: "101" }, INVALID_SCORES],
    ["a score with three decimals", { M: "85,255" }, INVALID_SCORES],
  ] as const)(
    "refuses %s and keeps nothing",
    async (_what, scores, refusal) => {
      await inTestDatabase(async (db) => {
        const { ani, penilai } = await addRecords(db);
        const sent = sentFor(ani);

        const saved = await saveAssessment(
          db,
          penilai,
          crypto.randomUUID(),
          { ...sent, scores: { ...sent.scores, ...scores } },
          MOMENT,
        );

        expect(saved).toEqual(refusal);
        expect(await keptOf(db, ani)).toEqual([]);
      });
    },
  );

  it("keeps scores with up to two decimals, typed with a comma or a dot, and a score of 0", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);
      const sent = sentFor(ani);
      const scores = { ...sent.scores, M: "85,25", E: "72.5", A: "0" };

      const saved = await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        { ...sent, scores },
        MOMENT,
      );

      expect(saved.ok).toBe(true);
      expect(await keptOf(db, ani)).toMatchObject([
        { scoreM: 85.25, scoreE: 72.5, scoreA: 0 },
      ]);
    });
  });

  it("refuses an unknown source and a note too long", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);

      const source = await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        { ...sentFor(ani), source: "rumor" },
        MOMENT,
      );
      const note = await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        { ...sentFor(ani), note: "a".repeat(501) },
        MOMENT,
      );

      expect(source).toEqual(UNKNOWN_SOURCE);
      expect(note).toEqual(NOTE_TOO_LONG);
      expect(await keptOf(db, ani)).toEqual([]);
    });
  });

  it("refuses a student who is not Aktif, one who was removed, and one who does not exist", async () => {
    await inTestDatabase(async (db) => {
      const { programId, ani, penilai } = await addRecords(db);
      const onLeave = await addTestStudent(db, programId, {
        nim: "9986020009",
        name: "Mahasiswa Uji Simpan Cuti",
        status: "on_leave",
      });
      await db
        .update(students)
        .set({ deletedAt: MOMENT, deletedBy: penilai.id })
        .where(eq(students.id, ani));

      for (const studentId of [onLeave, ani, crypto.randomUUID()]) {
        const saved = await saveAssessment(
          db,
          penilai,
          crypto.randomUUID(),
          sentFor(studentId),
          MOMENT,
        );
        expect(saved).toEqual(STUDENT_NOT_FOUND);
      }
      expect(await keptOf(db, onLeave)).toEqual([]);
      expect(await keptOf(db, ani)).toEqual([]);
    });
  });

  it("refuses a score above 70 sent by hand for a student under a Ringan or Sedang penalty, and keeps one of 70 at most", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);
      const recorder = await addTestRecorder(db);
      await addTestPenaltyOf(db, ani, recorder, {
        category: "light",
        level: 2,
      });
      const atMost: SentAssessment = {
        ...sentFor(ani),
        scores: { M: "70", E: "70", D: "65", A: "70", L: "40", I: "70,00" },
      };

      const refused = await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        { ...atMost, scores: { ...atMost.scores, I: "70,01" } },
        MOMENT,
      );
      expect(refused).toEqual(OVER_LIMIT);
      expect(await keptOf(db, ani)).toEqual([]);

      const kept = await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        atMost,
        MOMENT,
      );
      expect(kept).toEqual({ ok: true, value: "Mahasiswa Uji Asesmen 1" });
      expect(await keptOf(db, ani)).toHaveLength(1);
    });
  });

  it("does not limit a student under a Berat penalty", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);
      const recorder = await addTestRecorder(db);
      await addTestPenaltyOf(db, ani, recorder, {
        category: "heavy",
        level: 1,
      });

      const saved = await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        sentFor(ani),
        MOMENT,
      );

      expect(saved).toEqual({ ok: true, value: "Mahasiswa Uji Asesmen 1" });
    });
  });

  it("refuses while no academic period runs", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);

      const saved = await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        sentFor(ani),
        BEFORE_PERIOD,
      );

      expect(saved).toEqual(NO_PERIOD);
      expect(await keptOf(db, ani)).toEqual([]);
    });
  });

  it("keeps a form sent twice once, answering the second as the first, and refuses the same key with other scores", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);
      const id = crypto.randomUUID();
      const sent = sentFor(ani);

      const first = await saveAssessment(db, penilai, id, sent, MOMENT);
      const second = await saveAssessment(db, penilai, id, sent, MOMENT);
      const changed = await saveAssessment(
        db,
        penilai,
        id,
        { ...sent, scores: { ...sent.scores, M: "90" } },
        MOMENT,
      );

      expect(second).toEqual(first);
      expect(changed).toEqual(ASSESSMENT_ALREADY_SENT);
      expect(await keptOf(db, ani)).toHaveLength(1);
    });
  });

  it("writes a line in the log that cannot be edited: the saved assessment refuses any change", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);
      const id = crypto.randomUUID();
      await saveAssessment(db, penilai, id, sentFor(ani), MOMENT);

      const change = db.transaction((tx) =>
        tx
          .update(characterAssessments)
          .set({ scoreM: 40 })
          .where(eq(characterAssessments.id, id)),
      );

      await expect(change).rejects.toThrow();
      const [kept] = await keptOf(db, ani);
      expect(kept).toMatchObject({ scoreM: 80, enteredBy: penilai.id });
    });
  });
});

describe("searchAssessmentStudents", () => {
  it("offers the Aktif students found, with the scores of their latest assessment", async () => {
    await inTestDatabase(async (db) => {
      const { programId, ani, penilai } = await addRecords(db);
      await addTestStudent(db, programId, {
        nim: "9986020008",
        name: "Mahasiswa Uji Asesmen Cuti",
        status: "on_leave",
      });
      await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        sentFor(ani),
        MOMENT,
      );

      const found = await searchAssessmentStudents(db, penilai, "99860200");

      expect(found).toEqual([
        {
          id: ani,
          name: "Mahasiswa Uji Asesmen 1",
          nim: "9986020001",
          program: "Prodi Uji Simpan Asesmen",
          latest: { M: 80, E: 78, D: 84, A: 72, L: 82, I: 86 },
          limit: null,
        },
      ]);
    });
  });

  it("finds nothing for an empty text, or for an account without the right", async () => {
    await inTestDatabase(async (db) => {
      const { penilai } = await addRecords(db);
      const pengasuh = await addTestActor(db, "Pengasuh Uji Cari", ["mentor"]);

      expect(await searchAssessmentStudents(db, penilai, "")).toEqual([]);
      expect(await searchAssessmentStudents(db, pengasuh, "99860200")).toEqual(
        [],
      );
    });
  });
});

describe("readAssessmentPick", () => {
  it("gives the student the address asks the form to pick, with their latest scores", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);
      await saveAssessment(
        db,
        penilai,
        crypto.randomUUID(),
        sentFor(ani),
        MOMENT,
      );

      expect(await readAssessmentPick(db, penilai, ani)).toEqual({
        id: ani,
        name: "Mahasiswa Uji Asesmen 1",
        nim: "9986020001",
        program: "Prodi Uji Simpan Asesmen",
        latest: { M: 80, E: 78, D: 84, A: 72, L: 82, I: 86 },
        limit: null,
      });
    });
  });

  it("gives the limit of a student under a Ringan or Sedang penalty to Penilai Mahasiswa, who may not read discipline records, without its Uraian", async () => {
    await inTestDatabase(async (db) => {
      const { ani, penilai } = await addRecords(db);
      const recorder = await addTestRecorder(db);
      await addTestPenaltyOf(db, ani, recorder, {
        category: "medium",
        level: 1,
      });
      expect(may(penilai.roles, "view_discipline_records")).toBe(false);

      const pick = await readAssessmentPick(db, penilai, ani);
      const found = await searchAssessmentStudents(db, penilai, "99860200");

      expect(pick?.limit).toEqual({ category: "medium", level: 1 });
      expect(found[0]?.limit).toEqual({ category: "medium", level: 1 });
      expect(JSON.stringify([pick, found])).not.toContain(TEST_DESCRIPTION);
    });
  });

  it("picks nobody for an account without the right, a student who is not Aktif, one removed, or an id of nobody", async () => {
    await inTestDatabase(async (db) => {
      const { programId, ani, penilai } = await addRecords(db);
      const pengasuh = await addTestActor(db, "Pengasuh Uji Pilih", ["mentor"]);
      const onLeave = await addTestStudent(db, programId, {
        nim: "9986020009",
        name: "Mahasiswa Uji Pilih Cuti",
        status: "on_leave",
      });
      const removed = await addTestStudent(db, programId, {
        nim: "9986020010",
        name: "Mahasiswa Uji Pilih Dihapus",
        deletedAt: MOMENT,
      });

      expect(await readAssessmentPick(db, pengasuh, ani)).toBeNull();
      expect(await readAssessmentPick(db, penilai, onLeave)).toBeNull();
      expect(await readAssessmentPick(db, penilai, removed)).toBeNull();
      expect(
        await readAssessmentPick(db, penilai, crypto.randomUUID()),
      ).toBeNull();
    });
  });
});
