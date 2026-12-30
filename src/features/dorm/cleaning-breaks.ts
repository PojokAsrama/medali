import {
  and,
  asc,
  between,
  count,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lte,
  not,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormCleaningBreaks,
  dormCleaningDuties,
  dormCleaningPhotos,
} from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import type { Parsed } from "@/parsed";
import {
  breakDaysAfter,
  type CleaningBreak,
  parseBreak,
  type SentBreak,
} from "./cleaning-break-input";
import {
  BREAK_ENDED,
  BREAK_NOT_FOUND,
  breakSaved,
  CLEANING_NOT_ALLOWED,
  type KeptOnBreak,
} from "./cleaning-messages";
import { NEVER_JUDGED } from "./cleaning-schedule";

/** A "Libur" of the list, with the id it is ended by. */
export interface KeptBreak extends CleaningBreak {
  id: string;
}

const BREAK = {
  id: dormCleaningBreaks.id,
  dorm: dormCleaningBreaks.dorm,
  startsOn: dormCleaningBreaks.startsOn,
  endsOn: dormCleaningBreaks.endsOn,
  reason: dormCleaningBreaks.reason,
};

/** The breaks that turn cleaning off on a day. */
function coversDay(day: string): SQL | undefined {
  return and(
    lte(dormCleaningBreaks.startsOn, day),
    gte(dormCleaningBreaks.endsOn, day),
    or(
      isNull(dormCleaningBreaks.removedFrom),
      gt(dormCleaningBreaks.removedFrom, day),
    ),
  );
}

/**
 * Why cleaning is off on a day, by the dorms where it is. Of two breaks
 * on one day the one set first gives the reason.
 */
export async function readDaysOff(
  db: Database,
  dorms: readonly DormId[],
  day: string,
): Promise<Map<DormId, string>> {
  const breaks = await db
    .select(BREAK)
    .from(dormCleaningBreaks)
    .where(and(inArray(dormCleaningBreaks.dorm, [...dorms]), coversDay(day)))
    .orderBy(asc(dormCleaningBreaks.setAt), asc(dormCleaningBreaks.id));
  const reasons = new Map<DormId, string>();
  for (const { dorm, reason } of breaks) {
    if (!reasons.has(dorm)) reasons.set(dorm, reason);
  }
  return reasons;
}

/** Why cleaning is off in a dorm on a day, or null when it is not. */
export async function readDayOff(
  db: Database,
  dorm: DormId,
  day: string,
): Promise<string | null> {
  const reasons = await readDaysOff(db, [dorm], day);
  return reasons.get(dorm) ?? null;
}

/** The breaks of some dorms that still run or are to come, the soonest first. */
export async function readBreaksFrom(
  db: Database,
  dorms: readonly DormId[],
  today: string,
): Promise<KeptBreak[]> {
  return db
    .select(BREAK)
    .from(dormCleaningBreaks)
    .where(
      and(
        inArray(dormCleaningBreaks.dorm, [...dorms]),
        gte(dormCleaningBreaks.endsOn, today),
        isNull(dormCleaningBreaks.deletedAt),
      ),
    )
    .orderBy(asc(dormCleaningBreaks.startsOn), asc(dormCleaningBreaks.dorm));
}

/** Every day after `today` on which cleaning is off in a dorm. */
export async function readDaysOffAfter(
  db: Database,
  dorm: DormId,
  today: string,
): Promise<string[]> {
  const breaks = await readBreaksFrom(db, [dorm], today);
  return breaks.flatMap((each) => breakDaysAfter(each, today));
}

const HAS_PHOTO: SQL = sql`exists (select 1 from ${dormCleaningPhotos} where ${dormCleaningPhotos.dutyId} = ${dormCleaningDuties.id})`;

/** How many duties on the days of a break meet a condition. */
async function countOnBreak(
  db: Database,
  { dorm, startsOn, endsOn }: CleaningBreak,
  condition: SQL | undefined,
): Promise<number> {
  const [counted] = await db
    .select({ duties: count() })
    .from(dormCleaningDuties)
    .where(
      and(
        eq(dormCleaningDuties.dorm, dorm),
        between(dormCleaningDuties.day, startsOn, endsOn),
        condition,
      ),
    );
  return counted?.duties ?? 0;
}

/**
 * What the days of a break hold already, and keep: the duties BAM judged,
 * and those with photos that will not be judged.
 */
async function countKept(
  db: Database,
  set: CleaningBreak,
): Promise<KeptOnBreak> {
  return {
    judged: await countOnBreak(db, set, not(NEVER_JUDGED)),
    withProof: await countOnBreak(db, set, and(NEVER_JUDGED, HAS_PHOTO)),
  };
}

/**
 * "Liburkan": turns cleaning off in a dorm from a first to a last day,
 * today or later, with a reason. Those days get no duty, take no proof
 * and no judgement. Nothing is erased: a duty made already is hidden
 * while the break holds, with its photos kept, and one BAM judged before
 * stays with its judgement, which the answer says. `today` is the day on
 * campus.
 */
export async function setCleaningBreak(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  sent: SentBreak,
  today = campusDay(),
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_cleaning")) return CLEANING_NOT_ALLOWED;
  const parsed = parseBreak(sent, today);
  if (!parsed.ok) return parsed;
  await db
    .insert(dormCleaningBreaks)
    .values({ ...parsed.value, setBy: actor.id });
  const kept = await countKept(db, parsed.value);
  return { ok: true, value: breakSaved(parsed.value, kept) };
}

/**
 * "Akhiri libur": cleaning goes on again from `today`, the day on campus,
 * or a break still to come never starts. The days of it gone by stay off.
 */
export async function endCleaningBreak(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  breakId: string,
  today = campusDay(),
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_cleaning")) return CLEANING_NOT_ALLOWED;
  if (!isUuid(breakId)) return BREAK_NOT_FOUND;
  const ended = await db
    .update(dormCleaningBreaks)
    .set({ removedFrom: today, deletedAt: new Date(), deletedBy: actor.id })
    .where(
      and(
        eq(dormCleaningBreaks.id, breakId),
        gte(dormCleaningBreaks.endsOn, today),
        isNull(dormCleaningBreaks.deletedAt),
      ),
    )
    .returning({ id: dormCleaningBreaks.id });
  if (ended.length === 0) return BREAK_NOT_FOUND;
  return { ok: true, value: BREAK_ENDED };
}
