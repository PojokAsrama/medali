import {
  and,
  gt,
  gte,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { dormViolationAppeals, dormViolations } from "@/db/schema";
import type { AppealStatus } from "./appeal-ids";
import { BAM_CLARIFICATION } from "./violation-ids";
import type { PeriodDays } from "./violation-periods";
import {
  fileCountedBefore,
  lastEscalatedAnnouncement,
} from "./violation-status";

/*
 * Where a violation stands, for the `where` of a read: the same answer as
 * `violationStatus` gives at the same moment, which a check confirms.
 */

/** Not removed as a wrong entry after its announcement. */
export const NOT_REMOVED = isNull(dormViolations.removedAt);

/**
 * Neither cancelled before its announcement nor removed after it: a
 * violation that is anything else is never shown or counted.
 */
const KEPT = and(isNull(dormViolations.cancelledAt), NOT_REMOVED);

/** Not Klarifikasi ke BAM, which has no advocacy time and never goes up. */
const NOT_CLARIFICATION = ne(dormViolations.punishment, BAM_CLARIFICATION);

/** Not reduced by Pengelola Asrama, or its reduction undone. */
export const NOT_REDUCED = isNull(dormViolations.reducedAt);

/** Not cleared because BAM accepted its appeal, or its clearing undone. */
export const NOT_CLEARED = isNull(dormViolations.clearedAt);

/**
 * Whether a violation came from a violation file of BAM: its appeals go
 * through BAM, so it has Masa advokasi BAM in place of Masa advokasi.
 */
export const FROM_FILE = sql<boolean>`${dormViolations.uploadId} is not null`;

/** The violation has no appeal. A violation has one at most. */
const NO_APPEAL = sql`not exists (select 1 from ${dormViolationAppeals} where ${dormViolationAppeals.violationId} = ${dormViolations.id})`;

/** The violation has an appeal in this status. */
function appealIs(status: AppealStatus): SQL {
  return sql`exists (select 1 from ${dormViolationAppeals} where ${dormViolationAppeals.violationId} = ${dormViolations.id} and ${dormViolationAppeals.status} = ${status})`;
}

/**
 * Kept and announced at `now`: Masa advokasi, Advokasi
 * diproses, Advokasi diterima or Naik ke Pengelola.
 */
export function announcedBy(now: Date): SQL | undefined {
  return and(KEPT, lte(dormViolations.announcedAt, now));
}

/**
 * Kept and in Masa advokasi at `now`: announced, within 3
 * hours, no appeal, not from a violation file, and not Klarifikasi ke BAM.
 */
export function inAppealAt(now: Date): SQL | undefined {
  return and(
    announcedBy(now),
    NOT_CLARIFICATION,
    isNull(dormViolations.uploadId),
    gt(dormViolations.announcedAt, lastEscalatedAnnouncement(now)),
    NO_APPEAL,
  );
}

/** Kept and in Masa advokasi BAM at `now`: from a violation file, announced, not counting yet and not cleared. */
function inBamAppealAt(now: Date): SQL | undefined {
  return and(
    announcedBy(now),
    NOT_CLARIFICATION,
    NOT_CLEARED,
    isNotNull(dormViolations.uploadId),
    gte(dormViolations.announcedAt, fileCountedBefore(now)),
    NO_APPEAL,
  );
}

/** "Dalam masa advokasi" at `now`: Masa advokasi, that of BAM, or Advokasi diproses. */
export function inAppealOrWaitingAt(now: Date): SQL | undefined {
  return or(
    inAppealAt(now),
    inBamAppealAt(now),
    and(KEPT, appealIs("waiting")),
  );
}

/** Advokasi diterima, in Medali or, for one cleared, in BAM: it never counts. */
export const APPEAL_ACCEPTED = and(
  KEPT,
  or(appealIs("accepted"), isNotNull(dormViolations.clearedAt)),
);

/**
 * Kept, not reduced, not cleared, not Klarifikasi ke BAM, and gone up to
 * Pengelola Asrama at `now`: without an appeal, its appeal time over, in
 * Medali or in BAM, or its appeal rejected. Only these count.
 */
export function escalatedBy(now: Date): SQL | undefined {
  const timeOver = or(
    and(
      isNull(dormViolations.uploadId),
      lte(dormViolations.announcedAt, lastEscalatedAnnouncement(now)),
    ),
    and(
      isNotNull(dormViolations.uploadId),
      lt(dormViolations.announcedAt, fileCountedBefore(now)),
    ),
  );
  return and(
    KEPT,
    NOT_REDUCED,
    NOT_CLEARED,
    NOT_CLARIFICATION,
    or(and(timeOver, NO_APPEAL), appealIs("rejected")),
  );
}

/**
 * The points of the violations a grouped read holds that count at
 * `now`: those gone up to Pengelola Asrama, as `escalatedBy` tells, with
 * the points each kept. An accepted appeal, a reduction and a
 * clearing take a violation's points away; one "Belum berjenis" counts 0.
 */
export function countedPointsAt(now: Date): SQL<number> {
  return sql<number>`(coalesce(sum(${dormViolations.points}) filter (where ${escalatedBy(now)}), 0))::int`;
}

/** Announced at `now`, from the moment the campus day of `now` began. */
export function announcedToday(now: Date, dayStart: Date): SQL | undefined {
  return and(announcedBy(now), gte(dormViolations.announcedAt, dayStart));
}

/** A violation day of a period. */
export function inPeriodDays(days: PeriodDays): SQL | undefined {
  const from = gte(dormViolations.day, days.from);
  if (days.before === null) return from;
  return and(from, lt(dormViolations.day, days.before));
}
