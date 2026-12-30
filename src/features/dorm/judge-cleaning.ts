import { and, eq, lte, not, or, type SQL, sql } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormCleaningChanges,
  dormCleaningDuties,
  dormCleaningPhotos,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import {
  isNeverJudged,
  type Judgement,
  parseJudgement,
} from "./cleaning-assessment";
import { DUTY_ON_DAY_OFF } from "./cleaning-break-condition";
import { readDayOff } from "./cleaning-breaks";
import {
  ASSESSED_DUTY_NOT_FOUND,
  dayOffRefusal,
  JUDGE_NOT_ALLOWED,
  JUDGED_FIRST,
  JUDGED_TOO_EARLY,
  JUDGED_WORDS,
  NEEDS_AFTER_PHOTO,
} from "./cleaning-messages";
import { NEVER_JUDGED } from "./cleaning-schedule";
import { OWN_RECORD } from "./own-record";
import { isOwnRoomDuty } from "./own-room";

type Judge = Pick<Account, "id" | "roles" | "studentId">;

/** What "Memenuhi" or "Tidak memenuhi" sends, not trusted. */
export interface SentJudgement {
  dutyId: string;
  result: unknown;
  note: unknown;
}

/** Whether the room of a duty sent its photo after. */
const HAS_AFTER_PHOTO: SQL = sql`exists (select 1 from ${dormCleaningPhotos} where ${dormCleaningPhotos.dutyId} = ${dormCleaningDuties.id} and ${dormCleaningPhotos.side} = 'after')`;

/** Memenuhi only for a duty with a photo after; Tidak memenuhi always. */
function mayBeJudged(result: Judgement["result"]): SQL | undefined {
  return result === "met" ? HAS_AFTER_PHOTO : undefined;
}

/**
 * Why a duty was not judged: it is not there, not due yet, judged first,
 * on a day cleaning is off, or judged Memenuhi without a photo after.
 */
async function whyNotJudged(
  tx: Database,
  dutyId: string,
  today: string,
): Promise<{ ok: false; error: string }> {
  const [kept] = await tx
    .select({
      day: dormCleaningDuties.day,
      dorm: dormCleaningDuties.dorm,
      status: dormCleaningDuties.status,
      sentBackReason: dormCleaningDuties.sentBackReason,
    })
    .from(dormCleaningDuties)
    .where(eq(dormCleaningDuties.id, dutyId));
  if (!kept) return ASSESSED_DUTY_NOT_FOUND;
  if (kept.day > today) return JUDGED_TOO_EARLY;
  if (kept.status !== "scheduled") return JUDGED_FIRST;
  if (!isNeverJudged(kept)) return NEEDS_AFTER_PHOTO;
  const dayOff = await readDayOff(tx, kept.dorm, kept.day);
  if (dayOff !== null) return dayOffRefusal(dayOff);
  return NEEDS_AFTER_PHOTO;
}

async function judgeIn(
  tx: Database,
  judge: Judge,
  dutyId: string,
  judgement: Judgement,
  today: string,
): Promise<Parsed<string>> {
  const [judged] = await tx
    .update(dormCleaningDuties)
    .set({
      status: "judged",
      result: judgement.result,
      judgeNote: judgement.note,
      judgedBy: judge.id,
      judgedAt: WRITTEN_NOW,
    })
    .where(
      and(
        eq(dormCleaningDuties.id, dutyId),
        eq(dormCleaningDuties.status, "scheduled"),
        lte(dormCleaningDuties.day, today),
        or(not(DUTY_ON_DAY_OFF), not(NEVER_JUDGED)),
        mayBeJudged(judgement.result),
      ),
    )
    .returning({ judgedAt: dormCleaningDuties.judgedAt });
  if (!judged) return whyNotJudged(tx, dutyId, today);
  await tx.insert(dormCleaningChanges).values({
    dutyId,
    changedBy: judge.id,
    changedAt: judged.judgedAt ?? undefined,
    step: "judged",
    result: judgement.result,
    note: judgement.note,
  });
  return { ok: true, value: JUDGED_WORDS[judgement.result] };
}

/**
 * "Memenuhi" or "Tidak memenuhi" of BAM - BPHK or BAM - Kerumahtanggaan
 * on a duty that is Terjadwal, from its date on, with its Catatan and its
 * line in the log, all or nothing. Tidak memenuhi needs a note; Memenuhi
 * needs the photo after the room sent as proof. Refused
 * to a role without the right, Pengelola Asrama and BAM - KI among them,
 * for a duty of the room the account's own student lives in, and for one
 * of a day cleaning is off in its dorm, unless its judgement was sent
 * back: that one is still to be decided.
 * The database changes a duty only while it is Terjadwal, so of two
 * judgements at once the second waits for the first, then is refused.
 * `today` is the day on campus.
 */
export async function judgeDuty(
  db: Database,
  judge: Judge,
  sent: SentJudgement,
  today = campusDay(),
): Promise<Parsed<string>> {
  if (!may(judge.roles, "judge_dorm_cleaning")) return JUDGE_NOT_ALLOWED;
  if (!isUuid(sent.dutyId)) return ASSESSED_DUTY_NOT_FOUND;
  const judgement = parseJudgement(sent.result, sent.note);
  if (!judgement.ok) return judgement;
  if (await isOwnRoomDuty(db, judge, sent.dutyId, today)) return OWN_RECORD;
  return db.transaction((tx) =>
    judgeIn(tx, judge, sent.dutyId, judgement.value, today),
  );
}
