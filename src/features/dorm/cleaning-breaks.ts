import {
  and,
  asc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormCleaningBreaks } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import type { Parsed } from "@/parsed";
import { breakDaysAfter, type CleaningBreak } from "./cleaning-break-input";
import {
  BREAK_ENDED,
  BREAK_NOT_FOUND,
  CLEANING_NOT_ALLOWED,
} from "./cleaning-messages";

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
