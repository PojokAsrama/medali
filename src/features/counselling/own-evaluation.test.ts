// Sample NIMs of this file: 9986730000 to 9986730099.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { counsellingEvaluations, counsellingSessions } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readOwnEvaluation } from "./own-evaluation";
import { addConsentedPeople, TEST_SESSION } from "./test-sessions";
import { writeSession } from "./write-session";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on Jumat 23 October 2026.
const NOW = new Date("2026-10-23T03:00:00Z");

async function people(db: Database, nims: string[]) {
  return addConsentedPeople(db, "Prodi Uji Evaluasi Sendiri", nims);
}

async function written(
  db: Database,
  counsellor: AccountForAccess,
  studentId: string,
  day: string,
): Promise<string> {
  const id = randomUUID();
  const outcome = await writeSession(
    db,
    counsellor,
    { id, studentId },
    { ...TEST_SESSION, day },
    NOW,
  );
  if (outcome.kind !== "kept") throw new Error(outcome.error);
  return id;
}

async function evaluated(db: Database, sessionId: string) {
  await db.insert(counsellingEvaluations).values({
    sessionId,
    scores: [4, 4, 4, 4, 4, 4, 4, 4, 4],
    suggestion: "Saran uji.",
    sentAt: NOW,
  });
}

describe("the counselling evaluation a student is asked for on Profil saya", () => {
  it("is of the oldest session not yet evaluated, with its day", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor, students, studentIds } = await people(db, [
        "9986730001",
      ]);
      const [student] = students;
      const [studentId] = studentIds;
      if (!student || !studentId) throw new Error("Student missing.");
      await written(db, counsellor, studentId, "2026-10-21");
      const oldest = await written(db, counsellor, studentId, "2026-10-19");

      expect(await readOwnEvaluation(db, student)).toEqual({
        sessionId: oldest,
        day: "2026-10-19",
      });
    });
  });

  it("moves on to the next session once the oldest is evaluated, and is none once all are", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor, students, studentIds } = await people(db, [
        "9986730002",
      ]);
      const [student] = students;
      const [studentId] = studentIds;
      if (!student || !studentId) throw new Error("Student missing.");
      const oldest = await written(db, counsellor, studentId, "2026-10-19");
      const later = await written(db, counsellor, studentId, "2026-10-21");

      await evaluated(db, oldest);
      expect(await readOwnEvaluation(db, student)).toEqual({
        sessionId: later,
        day: "2026-10-21",
      });

      await evaluated(db, later);
      expect(await readOwnEvaluation(db, student)).toBeNull();
    });
  });

  it("is none for a session written before evaluations were asked", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor, students, studentIds } = await people(db, [
        "9986730003",
      ]);
      const [student] = students;
      const [studentId] = studentIds;
      if (!student || !studentId) throw new Error("Student missing.");
      const id = await written(db, counsellor, studentId, "2026-10-19");
      await db
        .update(counsellingSessions)
        .set({ asksEvaluation: false })
        .where(eq(counsellingSessions.id, id));

      expect(await readOwnEvaluation(db, student)).toBeNull();
    });
  });

  it("never shows a student the session of another student", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor, students, studentIds } = await people(db, [
        "9986730004",
        "9986730005",
      ]);
      const [, other] = students;
      const [studentId] = studentIds;
      if (!other || !studentId) throw new Error("Student missing.");
      await written(db, counsellor, studentId, "2026-10-19");

      expect(await readOwnEvaluation(db, other)).toBeNull();
    });
  });

  it("is none for an account without the right, also one tied to the student", async () => {
    await inTestDatabase(async (db) => {
      const { counsellor, students, studentIds } = await people(db, [
        "9986730006",
      ]);
      const [student] = students;
      const [studentId] = studentIds;
      if (!student || !studentId) throw new Error("Student missing.");
      await written(db, counsellor, studentId, "2026-10-19");
      const notStudent: AccountForAccess = {
        ...student,
        roles: ["counsellor"],
      };

      expect(await readOwnEvaluation(db, notStudent)).toBeNull();
      expect(await readOwnEvaluation(db, counsellor)).toBeNull();
    });
  });
});
