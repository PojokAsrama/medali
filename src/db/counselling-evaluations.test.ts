// Sample NIMs of this file: 9986720000 to 9986720099.
import { describe, expect, it } from "vitest";
import type { Database } from "./connect";
import {
  accounts,
  counsellingEvaluations,
  counsellingSessions,
  students,
  studyPrograms,
} from "./schema";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

const SCORES = [5, 4, 3, 2, 1, 5, 4, 3, 2];

async function addSession(
  db: Database,
  values: Partial<typeof counsellingSessions.$inferInsert> = {},
) {
  const [account] = await db
    .insert(accounts)
    .values({ name: "Akun Uji Evaluasi Konseling" })
    .returning();
  const [program] = await db
    .insert(studyPrograms)
    .values({ name: "Prodi Uji Evaluasi Konseling", code: "UJIEVALKONS" })
    .returning();
  if (!account || !program) throw new Error("The records were not added.");
  const [student] = await db
    .insert(students)
    .values({
      nim: "9986720001",
      name: "Mahasiswa Uji Evaluasi Konseling",
      studyProgramId: program.id,
      entryPath: "regular",
      sex: "female",
      cohortYear: 2026,
    })
    .returning();
  if (!student) throw new Error("The student was not added.");
  const now = new Date();
  const [session] = await db
    .insert(counsellingSessions)
    .values({
      studentId: student.id,
      day: "2026-10-19",
      kind: "individual_in_person",
      topic: "academic",
      notes: "Catatan uji.",
      followUp: "monitoring",
      writtenBy: account.id,
      writtenAt: now,
      changedBy: account.id,
      changedAt: now,
      ...values,
    })
    .returning();
  if (!session) throw new Error("The session was not added.");
  return session;
}

function addEvaluation(
  db: Database,
  sessionId: string,
  values: Partial<typeof counsellingEvaluations.$inferInsert> = {},
) {
  return db
    .insert(counsellingEvaluations)
    .values({
      sessionId,
      scores: SCORES,
      suggestion: "Saran uji.",
      sentAt: new Date(),
      ...values,
    })
    .returning();
}

describe("a counselling session and its evaluation", () => {
  it("asks no evaluation when nothing says it does, as for a session written before evaluations were asked", async () => {
    await inTestDatabase(async (db) => {
      const session = await addSession(db);

      expect(session.asksEvaluation).toBe(false);
    });
  });

  it("keeps the nine scores and Saran/Masukan of a session", async () => {
    await inTestDatabase(async (db) => {
      const session = await addSession(db, { asksEvaluation: true });

      const [kept] = await addEvaluation(db, session.id);

      expect(kept).toMatchObject({
        sessionId: session.id,
        scores: SCORES,
        suggestion: "Saran uji.",
      });
    });
  });

  it("keeps one evaluation per session at most", async () => {
    await inTestDatabase(async (db) => {
      const session = await addSession(db, { asksEvaluation: true });
      await addEvaluation(db, session.id);

      await expect(addEvaluation(db, session.id)).rejects.toThrow();
    });
  });

  it.each([
    ["fewer than nine scores", SCORES.slice(1)],
    ["more than nine scores", [...SCORES, 3]],
    ["a score of 0", [0, ...SCORES.slice(1)]],
    ["a score of 6", [6, ...SCORES.slice(1)]],
  ])("is refused %s", async (_name, scores) => {
    await inTestDatabase(async (db) => {
      const session = await addSession(db, { asksEvaluation: true });

      await expect(addEvaluation(db, session.id, { scores })).rejects.toThrow();
    });
  });

  it.each([
    ["empty", "   "],
    ["longer than 6000 characters", "a".repeat(6001)],
  ])("is refused a Saran/Masukan %s", async (_name, suggestion) => {
    await inTestDatabase(async (db) => {
      const session = await addSession(db, { asksEvaluation: true });

      await expect(
        addEvaluation(db, session.id, { suggestion }),
      ).rejects.toThrow();
    });
  });
});
