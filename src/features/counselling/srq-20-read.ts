import { and, desc, eq, isNotNull } from "drizzle-orm";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { counsellingSchedules } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { STUDENT_NOT_FOUND } from "./consent-words";
import { counsellingListReachOf } from "./counselling-list";
import { isListedStudent } from "./counselling-list-detail";
import { SCREENING_NOT_ALLOWED } from "./counselling-list-words";
import { type SrqScreeningView, srqAnswersOf } from "./srq-20";

/** The screening of the student's latest registration that has one. */
async function readLatestScreening(
  db: Database,
  studentId: string,
): Promise<SrqScreeningView | null> {
  const [latest] = await db
    .select({
      answers: counsellingSchedules.srqAnswers,
      note: counsellingSchedules.srqNote,
    })
    .from(counsellingSchedules)
    .where(
      and(
        eq(counsellingSchedules.studentId, studentId),
        isNotNull(counsellingSchedules.srqAnswers),
      ),
    )
    .orderBy(
      desc(counsellingSchedules.createdAt),
      desc(counsellingSchedules.id),
    )
    .limit(1);
  if (!latest || latest.answers === null || latest.note === null) return null;
  return { answers: srqAnswersOf(latest.answers), note: latest.note };
}

/**
 * The screening "Buka" shows of a student of "Daftar mahasiswa": the 20
 * answers and the Keterangan of their latest registration that has
 * them, or null for none. Refused, sending nothing, for an account
 * without the right and for a student it may not list. `studentId`
 * comes from outside.
 */
export async function openStudentScreening(
  db: Database,
  actor: AccountForAccess,
  studentId: unknown,
): Promise<Parsed<SrqScreeningView | null>> {
  const reach = counsellingListReachOf(actor);
  if (reach === null) return { ok: false, error: SCREENING_NOT_ALLOWED };
  if (typeof studentId !== "string" || !isUuid(studentId)) {
    return { ok: false, error: STUDENT_NOT_FOUND };
  }
  if (!(await isListedStudent(db, reach, studentId))) {
    return { ok: false, error: STUDENT_NOT_FOUND };
  }
  return { ok: true, value: await readLatestScreening(db, studentId) };
}
