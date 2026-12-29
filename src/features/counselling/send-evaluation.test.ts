// Sample NIMs of this file: 9986740000 to 9986740099.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import { ROLE_IDS } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { counsellingEvaluations, counsellingSessions } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  EVALUATION_ALREADY_SENT,
  EVALUATION_NOT_ALLOWED,
  SUGGESTION_TOO_LONG,
} from "./evaluation-words";
import { readOwnEvaluation } from "./own-evaluation";
import { sendEvaluation } from "./send-evaluation";
import { addConsentedPeople, TEST_SESSION } from "./test-sessions";
import { writeSession } from "./write-session";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on Jumat 23 October 2026.
const NOW = new Date("2026-10-23T03:00:00Z");

const SCORES = [5, 4, 3, 2, 1, 5, 4, 3, 2];

interface Asked {
  counsellor: AccountForAccess;
  student: AccountForAccess;
  other: AccountForAccess;
  sessionId: string;
}

async function asked(db: Database, nims: [string, string]): Promise<Asked> {
  const people = await addConsentedPeople(db, "Prodi Uji Kirim Evaluasi", nims);
  const [student, other] = people.students;
  const [studentId] = people.studentIds;
  if (!student || !other || !studentId) throw new Error("Student missing.");
  const sessionId = randomUUID();
  const outcome = await writeSession(
    db,
    people.counsellor,
    { id: sessionId, studentId },
    TEST_SESSION,
    NOW,
  );
  if (outcome.kind !== "kept") throw new Error(outcome.error);
  return { counsellor: people.counsellor, student, other, sessionId };
}

function evaluationsOf(db: Database, sessionId: string) {
  return db
    .select()
    .from(counsellingEvaluations)
    .where(eq(counsellingEvaluations.sessionId, sessionId));
}

describe("Kirim evaluasi of a student", () => {
  it("keeps the evaluation of their own session, after which it no longer asks", async () => {
    await inTestDatabase(async (db) => {
      const { student, sessionId } = await asked(db, [
        "9986740001",
        "9986740002",
      ]);

      const outcome = await sendEvaluation(
        db,
        student,
        { sessionId, scores: SCORES, suggestion: "  Saran uji.  " },
        NOW,
      );

      expect(outcome).toEqual({ ok: true, value: { sentAt: NOW } });
      expect(await evaluationsOf(db, sessionId)).toEqual([
        expect.objectContaining({
          scores: SCORES,
          suggestion: "Saran uji.",
          sentAt: NOW,
        }),
      ]);
      expect(await readOwnEvaluation(db, student)).toBeNull();
    });
  });

  it("keeps nothing with a statement unanswered or Saran/Masukan empty, naming what is missing", async () => {
    await inTestDatabase(async (db) => {
      const { student, sessionId } = await asked(db, [
        "9986740003",
        "9986740004",
      ]);

      const unanswered = await sendEvaluation(db, student, {
        sessionId,
        scores: SCORES.slice(0, 8),
        suggestion: "Saran uji.",
      });
      const empty = await sendEvaluation(db, student, {
        sessionId,
        scores: SCORES,
        suggestion: "  ",
      });

      expect(unanswered).toEqual({
        ok: false,
        error: "Belum diisi: pernyataan 9.",
      });
      expect(empty).toEqual({
        ok: false,
        error: "Belum diisi: Saran/Masukan.",
      });
      expect(await evaluationsOf(db, sessionId)).toEqual([]);
    });
  });

  it("keeps nothing with Saran/Masukan longer than 500 words, naming the limit", async () => {
    await inTestDatabase(async (db) => {
      const { student, sessionId } = await asked(db, [
        "9986740005",
        "9986740006",
      ]);
      const suggestion = Array.from({ length: 501 }, () => "baik").join(" ");

      const outcome = await sendEvaluation(db, student, {
        sessionId,
        scores: SCORES,
        suggestion,
      });

      expect(outcome).toEqual({ ok: false, error: SUGGESTION_TOO_LONG });
      expect(await evaluationsOf(db, sessionId)).toEqual([]);
    });
  });

  it("refuses a second evaluation of the same session, keeping the first as it was", async () => {
    await inTestDatabase(async (db) => {
      const { student, sessionId } = await asked(db, [
        "9986740007",
        "9986740008",
      ]);
      const first = { sessionId, scores: SCORES, suggestion: "Pertama." };
      await sendEvaluation(db, student, first, NOW);

      const again = await sendEvaluation(db, student, {
        ...first,
        scores: SCORES.map(() => 1),
        suggestion: "Kedua.",
      });

      expect(again).toEqual({ ok: false, error: EVALUATION_ALREADY_SENT });
      expect(await evaluationsOf(db, sessionId)).toEqual([
        expect.objectContaining({ scores: SCORES, suggestion: "Pertama." }),
      ]);
    });
  });

  it("refuses the session of another student, keeping nothing", async () => {
    await inTestDatabase(async (db) => {
      const { other, sessionId } = await asked(db, [
        "9986740009",
        "9986740010",
      ]);

      const outcome = await sendEvaluation(db, other, {
        sessionId,
        scores: SCORES,
        suggestion: "Saran uji.",
      });

      expect(outcome).toEqual({ ok: false, error: EVALUATION_NOT_ALLOWED });
      expect(await evaluationsOf(db, sessionId)).toEqual([]);
    });
  });

  it("refuses a session written before evaluations were asked, and what is no session key", async () => {
    await inTestDatabase(async (db) => {
      const { student, sessionId } = await asked(db, [
        "9986740011",
        "9986740012",
      ]);
      await db
        .update(counsellingSessions)
        .set({ asksEvaluation: false })
        .where(eq(counsellingSessions.id, sessionId));
      const sent = { scores: SCORES, suggestion: "Saran uji." };

      const before = await sendEvaluation(db, student, { ...sent, sessionId });
      const noKey = await sendEvaluation(db, student, {
        ...sent,
        sessionId: "bukan-kunci",
      });

      expect(before).toEqual({ ok: false, error: EVALUATION_NOT_ALLOWED });
      expect(noKey).toEqual({ ok: false, error: EVALUATION_NOT_ALLOWED });
      expect(await evaluationsOf(db, sessionId)).toEqual([]);
    });
  });

  it("refuses every role but Mahasiswa, also on an account tied to the student", async () => {
    await inTestDatabase(async (db) => {
      const { student, sessionId } = await asked(db, [
        "9986740013",
        "9986740014",
      ]);
      const sent = { sessionId, scores: SCORES, suggestion: "Saran uji." };

      for (const role of ROLE_IDS.filter((each) => each !== "student")) {
        const outcome = await sendEvaluation(
          db,
          { ...student, roles: [role] },
          sent,
        );
        expect(outcome).toEqual({ ok: false, error: EVALUATION_NOT_ALLOWED });
      }
      expect(await evaluationsOf(db, sessionId)).toEqual([]);
    });
  });
});
