import { and, eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { readAcademicPeriods } from "@/academic-periods/stored-periods";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  disciplinePenalties,
  disciplinePenaltyChanges,
  students,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import { HAS_AGENCY } from "@/discipline-penalties/has-agency";
import type {
  CorrectablePenalty,
  CorrectionOutcome,
} from "./penalty-correction";
import type { PenaltyCorrection } from "./penalty-ids";
import { parseCorrection, type SentCorrection } from "./penalty-input";
import {
  FIXED_PARTS,
  NOT_ALLOWED_TO_CORRECT,
  PENALTY_NOT_FOUND,
  PENALTY_OUTDATED,
  PLACE_NEEDS_AGENCY,
  STATUS_IS_SET,
} from "./penalty-messages";
import { ruleOf } from "./penalty-rules";

const CORRECTABLE = {
  id: disciplinePenalties.id,
  studentId: disciplinePenalties.studentId,
  name: students.name,
  category: disciplinePenalties.category,
  level: disciplinePenalties.level,
  status: disciplinePenalties.status,
  day: disciplinePenalties.day,
  description: disciplinePenalties.description,
  decisionNumber: disciplinePenalties.decisionNumber,
  socialWorkForms: disciplinePenalties.socialWorkForms,
  socialWorkOther: disciplinePenalties.socialWorkOther,
  socialWorkPlace: disciplinePenalties.socialWorkPlace,
  socialWorkStartsOn: disciplinePenalties.socialWorkStartsOn,
  socialWorkEndsOn: disciplinePenalties.socialWorkEndsOn,
  savedAt: disciplinePenalties.savedAt,
  conditionsMet: disciplinePenalties.conditionsMet,
  decision: disciplinePenalties.decision,
  version: disciplinePenalties.version,
  hasAgency: HAS_AGENCY,
};

/**
 * A penalty of a student the actor's roles that record penalties see,
 * whatever the student's status now: the penalty of a suspended student
 * may have been recorded wrongly too.
 */
function selectCorrectable(db: Database, actor: AccountForAccess, id: string) {
  const seen = visibleTo(
    rowLimitForAction(actor, "record_discipline_penalties"),
  );
  return db
    .select(CORRECTABLE)
    .from(disciplinePenalties)
    .innerJoin(students, eq(students.id, disciplinePenalties.studentId))
    .where(and(eq(disciplinePenalties.id, id), seen));
}

type HeldPenalty = Awaited<ReturnType<typeof selectCorrectable>>[number];

function correctableOf(held: HeldPenalty): CorrectablePenalty {
  const { savedAt, conditionsMet, decision, ...shown } = held;
  return { ...shown, recordedOn: campusDay(savedAt) };
}

function correctionOf(penalty: PenaltyCorrection): PenaltyCorrection {
  return {
    day: penalty.day,
    description: penalty.description,
    decisionNumber: penalty.decisionNumber,
    socialWorkForms: penalty.socialWorkForms,
    socialWorkOther: penalty.socialWorkOther,
    socialWorkPlace: penalty.socialWorkPlace,
    socialWorkStartsOn: penalty.socialWorkStartsOn,
    socialWorkEndsOn: penalty.socialWorkEndsOn,
  };
}

function sameCorrection(
  one: PenaltyCorrection,
  other: PenaltyCorrection,
): boolean {
  return (
    one.day === other.day &&
    one.description === other.description &&
    one.decisionNumber === other.decisionNumber &&
    one.socialWorkForms.join() === other.socialWorkForms.join() &&
    one.socialWorkOther === other.socialWorkOther &&
    one.socialWorkPlace === other.socialWorkPlace &&
    one.socialWorkStartsOn === other.socialWorkStartsOn &&
    one.socialWorkEndsOn === other.socialWorkEndsOn
  );
}

/** Whether what was sent names another student, Kategori or Jenjang than those kept. */
function changesFixedPart(held: HeldPenalty, sent: SentCorrection): boolean {
  return (
    sent.studentId !== held.studentId ||
    sent.category !== held.category ||
    sent.level !== String(held.level)
  );
}

/**
 * "Ubah" of one penalty, of a student the account may record for. Null,
 * reading nothing, for an account without that right or a key that is
 * none; null too for a penalty that does not exist or is outside the
 * account's rows.
 */
export async function readCorrectablePenalty(
  db: Database,
  actor: AccountForAccess,
  id: string,
): Promise<CorrectablePenalty | null> {
  if (!may(actor.roles, "record_discipline_penalties")) return null;
  if (!isUuid(id)) return null;
  const [found] = await selectCorrectable(db, actor, id);
  return found ? correctableOf(found) : null;
}

/**
 * Keeps the correction with a version up, and logs it with what it was
 * before. The status, the conditions and the Keputusan stay as they
 * were, and the log line says so. Written only while the penalty still
 * has the version it was held with: undefined otherwise.
 */
async function keepCorrection(
  tx: Database,
  actorId: string,
  held: HeldPenalty,
  after: PenaltyCorrection,
): Promise<CorrectablePenalty | undefined> {
  const version = held.version + 1;
  const written = await tx
    .update(disciplinePenalties)
    .set({ ...after, version })
    .where(
      and(
        eq(disciplinePenalties.id, held.id),
        eq(disciplinePenalties.version, held.version),
      ),
    )
    .returning({ id: disciplinePenalties.id });
  if (written.length === 0) return undefined;
  await tx.insert(disciplinePenaltyChanges).values({
    penaltyId: held.id,
    changedBy: actorId,
    changedAt: WRITTEN_NOW,
    action: "corrected",
    statusBefore: held.status,
    statusAfter: held.status,
    conditionsBefore: held.conditionsMet,
    conditionsAfter: held.conditionsMet,
    decisionBefore: held.decision,
    decisionAfter: held.decision,
    correctionBefore: correctionOf(held),
    correctionAfter: after,
  });
  return { ...correctableOf(held), ...after, version };
}

/**
 * The correction of a held penalty. It is held so a second correction
 * waits for the first, then finds the version gone up.
 */
async function correct(
  tx: Database,
  actor: AccountForAccess,
  id: string,
  version: number,
  sent: SentCorrection,
  today: string,
): Promise<CorrectionOutcome> {
  const [held] = await selectCorrectable(tx, actor, id).for("update", {
    of: disciplinePenalties,
  });
  if (held === undefined) return PENALTY_NOT_FOUND;
  if (held.status === "set") return STATUS_IS_SET;
  const current = correctableOf(held);
  const outdated = { ...PENALTY_OUTDATED, current };
  if (held.version !== version) return outdated;
  if (changesFixedPart(held, sent)) return FIXED_PARTS;
  const periods = await readAcademicPeriods(tx);
  const rule = ruleOf(held.category, held.level);
  const parsed = parseCorrection(
    sent,
    rule,
    today,
    current.recordedOn,
    periods,
  );
  if (!parsed.ok) return parsed;
  const after = parsed.value;
  if (after.socialWorkPlace === "home_agency" && !held.hasAgency) {
    return PLACE_NEEDS_AGENCY;
  }
  if (sameCorrection(correctionOf(held), after)) {
    return { ok: true, value: current };
  }
  const kept = await keepCorrection(tx, actor.id, held, after);
  if (kept === undefined) return outdated;
  return { ok: true, value: kept };
}

/**
 * "Simpan" of "Ubah": corrects the Tanggal pelanggaran, Uraian, Nomor
 * keputusan and kerja sosial of a kept penalty, by the rules of "Simpan
 * pelanggaran", with a line in the log. Refused, with nothing kept, for
 * a role without the right to record, for a penalty it may not see, for
 * a Ditetapkan penalty, for one changed since the form showed `version`,
 * for another student, Kategori or Jenjang than those kept, and for what
 * the rules refuse.
 */
export async function correctDisciplinePenalty(
  db: Database,
  actor: AccountForAccess,
  id: string,
  version: number,
  sent: SentCorrection,
  moment: Date = new Date(),
): Promise<CorrectionOutcome> {
  if (!may(actor.roles, "record_discipline_penalties")) {
    return NOT_ALLOWED_TO_CORRECT;
  }
  if (!isUuid(id)) return PENALTY_NOT_FOUND;
  const today = campusDay(moment);
  return db.transaction((tx) => correct(tx, actor, id, version, sent, today));
}
