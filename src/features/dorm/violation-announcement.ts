import {
  and,
  asc,
  count,
  desc,
  eq,
  isNotNull,
  isNull,
  type SQL,
  sql,
} from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  dormFollowUpMarks,
  dormViolationAppeals,
  dormViolations,
  students,
} from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import { pageWithin } from "@/ui/list-pages";
import type { AppealStatus } from "./appeal-ids";
import type { FollowUpMark } from "./follow-up-words";
import { OPEN_FOLLOW_UPS } from "./violation-address";
import {
  announcedBy,
  FROM_FILE,
  NOT_CLEARED,
  NOT_REDUCED,
} from "./violation-conditions";
import {
  BAM_CLARIFICATION,
  type Punishment,
  VIOLATIONS_PAGE_SIZE,
} from "./violation-ids";

/** An announced violation, as the lists of the tab show it. */
export interface AnnouncedViolation {
  id: string;
  day: string;
  studentId: string;
  name: string;
  nim: string;
  dorm: DormId;
  reason: string;
  /**
   * The points it keeps, or null while it is "Belum berjenis". Klarifikasi
   * ke BAM has no type and never counts, so it shows 0.
   */
  points: number | null;
  punishment: Punishment;
  otherPunishment: string;
  announcedAt: Date;
  /** Whether it came from a violation file of BAM, so its appeals go through BAM. */
  fromFile: boolean;
  /** Only the result of its appeal, or null without one: never its reason. */
  appeal: AppealStatus | null;
  /** Only whether Pengelola Asrama reduced it: residents never see who or when. */
  reduced: boolean;
  /** Dasar pengurangan; empty while it is not reduced. */
  reductionReason: string;
  /** Only whether it was cleared because BAM accepted its appeal: the reason, who and when show in its history alone. */
  cleared: boolean;
  /**
   * Its Binsik or TKS that was not carried out, or null for none. Never
   * in the announcement a resident reads: only staff and the resident it
   * is about see it.
   */
  followUp: FollowUpMark | null;
}

/** A violation day with announced violations, and how many. */
export interface AnnouncementDay {
  day: string;
  count: number;
}

/** "Pengumuman pelanggaran": the days to choose from, and one day's page. */
export interface Announcement {
  /** Every day with an announced violation, the latest first. */
  days: AnnouncementDay[];
  /** The day shown, or null when nothing is announced. */
  day: string | null;
  rows: AnnouncedViolation[];
  /** How many announced violations the day holds. */
  matching: number;
  page: number;
}

/** "Pengumuman pelanggaran" for staff, who also see the follow-ups not carried out. */
export interface StaffAnnouncement extends Announcement {
  /** How many follow-ups are open, of any day. */
  openFollowUps: number;
  /** Whether the rows are those instead of one day's, so `day` is null. */
  showsOpen: boolean;
}

/** The appeal of a violation, for the lists, which read only its status. */
export const APPEAL_OF_VIOLATION = eq(
  dormViolationAppeals.violationId,
  dormViolations.id,
);

/** The mark of a violation, for the lists: it has one at most. */
export const FOLLOW_UP_OF_VIOLATION = eq(
  dormFollowUpMarks.violationId,
  dormViolations.id,
);

/**
 * What a list of announced violations reads of each. Its read joins the
 * students, and with a left join the appeals by `APPEAL_OF_VIOLATION`
 * and the marks by `FOLLOW_UP_OF_VIOLATION`.
 */
export const ANNOUNCED_FIELDS = {
  id: dormViolations.id,
  day: dormViolations.day,
  studentId: dormViolations.studentId,
  name: students.name,
  nim: students.nim,
  dorm: dormViolations.dorm,
  reason: dormViolations.reason,
  points: sql<
    number | null
  >`case when ${dormViolations.punishment} = ${BAM_CLARIFICATION} then 0 when ${dormViolations.typeId} is null then null else ${dormViolations.points} end`,
  punishment: dormViolations.punishment,
  otherPunishment: dormViolations.otherPunishment,
  announcedAt: dormViolations.announcedAt,
  fromFile: FROM_FILE,
  appeal: dormViolationAppeals.status,
  reduced: sql<boolean>`${dormViolations.reducedAt} is not null`,
  reductionReason: dormViolations.reductionReason,
  cleared: sql<boolean>`${dormViolations.clearedAt} is not null`,
  followUp: {
    heldDay: dormFollowUpMarks.heldDay,
    closedAt: dormFollowUpMarks.closedAt,
  },
};

/** The days with announced violations, the latest first. */
async function readDays(
  db: Database,
  where: SQL | undefined,
): Promise<AnnouncementDay[]> {
  return db
    .select({ day: dormViolations.day, count: count() })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .where(where)
    .groupBy(dormViolations.day)
    .orderBy(desc(dormViolations.day));
}

/** One page of announced violations with their marks, in `order`. */
function readRows(
  db: Database,
  where: SQL | undefined,
  order: SQL[],
  page: number,
): Promise<AnnouncedViolation[]> {
  return db
    .select(ANNOUNCED_FIELDS)
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .leftJoin(dormViolationAppeals, APPEAL_OF_VIOLATION)
    .leftJoin(dormFollowUpMarks, FOLLOW_UP_OF_VIOLATION)
    .where(where)
    .orderBy(...order)
    .limit(VIOLATIONS_PAGE_SIZE)
    .offset((page - 1) * VIOLATIONS_PAGE_SIZE);
}

/** One violation day of the `announced` violations, with their marks. */
async function readDay(
  db: Database,
  announced: SQL | undefined,
  askedDay: string | null,
  page: number,
): Promise<Announcement> {
  const days = await readDays(db, announced);
  const chosen = days.find((each) => each.day === askedDay) ?? days[0];
  if (!chosen) return { days, day: null, rows: [], matching: 0, page: 1 };
  const shown = pageWithin(page, chosen.count, VIOLATIONS_PAGE_SIZE);
  const rows = await readRows(
    db,
    and(announced, eq(dormViolations.day, chosen.day)),
    [
      asc(dormViolations.announcedAt),
      asc(students.name),
      asc(dormViolations.id),
    ],
    shown,
  );
  return { days, day: chosen.day, rows, matching: chosen.count, page: shown };
}

function announcedIn(scope: SQL | undefined, now: Date): SQL | undefined {
  return and(announcedBy(now), NOT_REDUCED, NOT_CLEARED, scope);
}

/**
 * "Pengumuman pelanggaran": the violations announced at `now`, by the
 * server's clock, of the students `scope` holds, for one violation day:
 * the day asked for when it has any, or else the latest. Nothing shows
 * before its hour, and a cancelled, reduced or cleared one never. The earliest
 * announced first, then by name, 20 a page. Without the follow-ups not
 * carried out, which a whole dorm does not see.
 */
export async function readAnnouncement(
  db: Database,
  scope: SQL | undefined,
  now: Date,
  askedDay: string | null,
  page: number,
): Promise<Announcement> {
  const shown = await readDay(db, announcedIn(scope, now), askedDay, page);
  const rows = shown.rows.map((row) => ({ ...row, followUp: null }));
  return { ...shown, rows };
}

/**
 * The same for staff, each violation with its follow-up not carried out;
 * or, when `OPEN_FOLLOW_UPS` is asked for in place of a day, every
 * announced violation of any day whose follow-up is still open, the
 * latest held first.
 */
export async function readStaffAnnouncement(
  db: Database,
  scope: SQL | undefined,
  now: Date,
  asked: string | null,
  page: number,
): Promise<StaffAnnouncement> {
  const announced = announcedIn(scope, now);
  const open = and(
    announced,
    isNotNull(dormFollowUpMarks.id),
    isNull(dormFollowUpMarks.closedAt),
  );
  const [counted] = await db
    .select({ amount: count() })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .innerJoin(dormFollowUpMarks, FOLLOW_UP_OF_VIOLATION)
    .where(open);
  const openFollowUps = counted?.amount ?? 0;
  if (asked !== OPEN_FOLLOW_UPS) {
    const shown = await readDay(db, announced, asked, page);
    return { ...shown, openFollowUps, showsOpen: false };
  }
  const shown = pageWithin(page, openFollowUps, VIOLATIONS_PAGE_SIZE);
  const rows = await readRows(
    db,
    open,
    [
      desc(dormFollowUpMarks.heldDay),
      asc(students.name),
      asc(dormViolations.id),
    ],
    shown,
  );
  return {
    days: await readDays(db, announced),
    day: null,
    rows,
    matching: openFollowUps,
    page: shown,
    openFollowUps,
    showsOpen: true,
  };
}
