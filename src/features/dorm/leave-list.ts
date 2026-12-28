import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import { containsPattern } from "@/db/contains-pattern";
import {
  accounts,
  dormLeaveRecommendations,
  dormLeaves,
  dormRoomPlaces,
  dormRooms,
  students,
} from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import { DORM_NAMES, type DormId } from "@/dorms/dorms";
import { dormInSql, isPlaceRoomOf } from "@/dorms/resident-condition";
import { shownMoment } from "@/ui/day";
import { pageWithin } from "@/ui/list-pages";
import type { ActivityRow } from "./activity-row";
import { readDepartures, type StoredDeparture } from "./departure-store";
import { latestExtension } from "./extension-rules";
import { readExtensions } from "./extension-store";
import {
  LEAVE_CARDS_PAGE_SIZE,
  type LeaveFilters,
  type StatusChoice,
} from "./leave-address";
import {
  type ExtensionWords,
  type LeaveCard,
  type RecommendationWords,
  type ReturnWords,
  warningsOf,
} from "./leave-card";
import { coveredActivities } from "./leave-cover";
import { APPROVED_STATUSES } from "./leave-ids";
import { rowOfLeave } from "./leave-row";
import { readActivityRows } from "./leave-store";
import { campusTimeOf } from "./leave-time";
import { readRecommendations } from "./recommendation-store";
import { departureCardOf, type ReportCard, reportCardOf } from "./return-card";
import { lateAt, outAt, REPORT_WAITING } from "./return-conditions";
import { returnNoteLine } from "./return-note";
import {
  isLateReturn,
  isOpenReport,
  isOut,
  timelinessOf,
} from "./return-rules";
import { type LatestStoredReport, readLatestReports } from "./return-store";

/** The numbers above the list. */
export interface LeaveCounts {
  /** Menunggu verifikasi: the requests that wait. */
  waiting: number;
  /** Laporan kembali menunggu: reports of a return that wait for a check. */
  waitingReports: number;
  /** Sedang di luar: residents out on leave now. */
  out: number;
  /** Terlambat kembali: leave late now, those already back among them. */
  late: number;
  /** Izin 30 hari terakhir: approved, Selesai or not, starting in the last 30 days. */
  recentApproved: number;
}

/** One page of the cards, and how many match the filters in all. */
export interface LeaveList {
  cards: LeaveCard[];
  matching: number;
  /** The page shown: the one asked for, or the last one there is. */
  page: number;
}

export interface LeaveBoard {
  counts: LeaveCounts;
  list: LeaveList;
  /** The moment it was read, as a time on campus such as 2026-10-14T16:20. */
  asOf: string;
}

const EVERY_LEAVE: LeaveFilters = { query: "", status: "all", kind: "all" };

const DAYS_COUNTED = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** How many requests match, with their students. */
export async function countWhere(db: Database, condition: SQL | undefined) {
  const [counted] = await db
    .select({ matching: count() })
    .from(dormLeaves)
    .innerJoin(students, eq(students.id, dormLeaves.studentId))
    .where(condition);
  return counted?.matching ?? 0;
}

async function readCounts(
  db: Database,
  visible: SQL,
  now: Date,
): Promise<LeaveCounts> {
  const since = new Date(now.getTime() - DAYS_COUNTED * DAY_MS);
  const [waiting, waitingReports, out, late, recentApproved] =
    await Promise.all([
      countWhere(db, and(visible, eq(dormLeaves.status, "submitted"))),
      countWhere(db, and(visible, REPORT_WAITING)),
      countWhere(db, and(visible, outAt(now))),
      countWhere(db, and(visible, lateAt(now))),
      countWhere(
        db,
        and(
          visible,
          inArray(dormLeaves.status, APPROVED_STATUSES),
          gte(dormLeaves.startsAt, since),
          lte(dormLeaves.startsAt, now),
        ),
      ),
    ]);
  return { waiting, waitingReports, out, late, recentApproved };
}

function ofStudentFound(query: string): SQL | undefined {
  if (query === "") return undefined;
  const pattern = containsPattern(query);
  return or(ilike(students.name, pattern), ilike(students.nim, pattern));
}

/** The leave a status choice narrows the list to, at a moment. */
function ofStatus(status: StatusChoice, now: Date): SQL | undefined {
  switch (status) {
    case "all":
      return undefined;
    case "reports":
      return REPORT_WAITING;
    case "out":
      return outAt(now);
    case "late":
      return lateAt(now);
    default:
      return eq(dormLeaves.status, status);
  }
}

function matching(
  filters: LeaveFilters,
  visible: SQL,
  now: Date,
): SQL | undefined {
  const { status, kind, query } = filters;
  return and(
    visible,
    ofStatus(status, now),
    kind === "all" ? undefined : eq(dormLeaves.kind, kind),
    ofStudentFound(query),
  );
}

/** Whether a request was recommended by BAM - KI or BAM - Kesehatan. */
const IS_RECOMMENDED = sql<boolean>`exists (select 1 from ${dormLeaveRecommendations} where ${dormLeaveRecommendations.leaveId} = ${dormLeaves.id})`;

/**
 * Those that wait come recommended first, then the others, each soonest
 * first, as they are decided in that order; any other list the latest
 * start first.
 */
function orderOf(filters: LeaveFilters) {
  if (filters.status === "submitted") {
    return [desc(IS_RECOMMENDED), asc(dormLeaves.startsAt), asc(dormLeaves.id)];
  }
  return [desc(dormLeaves.startsAt), asc(dormLeaves.id)];
}

const recorder = alias(accounts, "recorder");

/**
 * Whether the picture of a request may be opened: always, when no reach
 * is given, never for a null one.
 */
function attachmentOpenIn(attachments: SQL | null | undefined): SQL<boolean> {
  if (attachments === undefined) return sql<boolean>`true`;
  if (attachments === null) return sql<boolean>`false`;
  return sql<boolean>`coalesce((${attachments}), false)`;
}

function readPage(
  db: Database,
  condition: SQL | undefined,
  filters: LeaveFilters,
  dorm: SQL<DormId | null>,
  page: number,
  attachments: SQL | null | undefined,
) {
  return db
    .select({
      leave: dormLeaves,
      attachmentOpen: attachmentOpenIn(attachments),
      name: students.name,
      nim: students.nim,
      dorm,
      room: dormRooms.number,
      decidedBy: accounts.name,
      recordedBy: recorder.name,
    })
    .from(dormLeaves)
    .innerJoin(students, eq(students.id, dormLeaves.studentId))
    .leftJoin(dormRoomPlaces, eq(dormRoomPlaces.studentId, students.id))
    .leftJoin(
      dormRooms,
      and(eq(dormRooms.id, dormRoomPlaces.roomId), isPlaceRoomOf(dorm)),
    )
    .leftJoin(accounts, eq(accounts.id, dormLeaves.decidedBy))
    .leftJoin(recorder, eq(recorder.id, dormLeaves.returnRecordedBy))
    .where(condition)
    .orderBy(...orderOf(filters))
    .limit(LEAVE_CARDS_PAGE_SIZE)
    .offset((page - 1) * LEAVE_CARDS_PAGE_SIZE);
}

type PageRow = Awaited<ReturnType<typeof readPage>>[number];

/** Where a student lives today, as a card of staff says it. */
export function roomWords(dorm: DormId | null, room: string | null): string {
  if (dorm === null) return "Tidak tinggal di asrama";
  if (room === null) return `${DORM_NAMES[dorm]}, belum diplot`;
  return `${DORM_NAMES[dorm]}, kamar ${room}`;
}

/** The versions of the activities the ITMK requests of a page may cover. */
function readRowsFor(db: Database, rows: PageRow[]): Promise<ActivityRow[]> {
  const dorms = new Set<DormId>();
  const days: string[] = [];
  for (const { leave, dorm } of rows) {
    if (leave.kind !== "skip_activities" || dorm === null) continue;
    dorms.add(dorm);
    days.push(campusDay(leave.startsAt), campusDay(leave.endsAt));
  }
  days.sort();
  const [first] = days;
  const last = days.at(-1);
  if (first === undefined || last === undefined) return Promise.resolve([]);
  return readActivityRows(db, [...dorms], first, last);
}

function reportOf(
  stored: LatestStoredReport | undefined,
  endsAt: Date,
): ReportCard | null {
  if (stored === undefined) return null;
  return reportCardOf(stored.report, stored, endsAt);
}

function returnedOf(row: PageRow): ReturnWords | null {
  const { returnedAt, returnRecordedBy, endsAt, returnNote, returnNoteText } =
    row.leave;
  if (returnedAt === null) return null;
  return {
    at: shownMoment(returnedAt),
    timeliness: timelinessOf(returnedAt, endsAt),
    recordedBy: returnRecordedBy === null ? null : (row.recordedBy ?? "-"),
    note: returnNoteLine(returnNote, returnNoteText),
  };
}

/** The reports of a page: the latest of a return, and of leaving, by leave. */
interface PageReports {
  returns: Map<string, LatestStoredReport>;
  departures: Map<string, StoredDeparture>;
  recommendations: Map<string, RecommendationWords[]>;
  extensions: Map<string, ExtensionWords[]>;
}

function cardOf(
  row: PageRow,
  activities: ActivityRow[],
  reports: PageReports,
  now: Date,
): LeaveCard {
  const { leave, dorm } = row;
  const span = { start: leave.startsAt, end: leave.endsAt };
  const isSkipping = leave.kind === "skip_activities";
  const covered =
    isSkipping && dorm !== null
      ? coveredActivities(activities, dorm, span)
      : [];
  const decision =
    row.decidedBy === null
      ? null
      : { by: row.decidedBy, note: leave.decisionNote };
  const latest = reports.returns.get(leave.id);
  const departure = reports.departures.get(leave.id);
  const waiting = isOpenReport(latest?.report ?? null) ? latest : undefined;
  const shown = rowOfLeave(leave, covered);
  return {
    ...shown,
    attachment: row.attachmentOpen ? shown.attachment : null,
    endsAt: campusTimeOf(leave.endsAt),
    extendsUntil: campusTimeOf(latestExtension(leave.startsAt, leave.endsAt)),
    extensions: reports.extensions.get(leave.id) ?? [],
    attachmentRemoved: row.attachmentOpen ? shown.attachmentRemoved : null,
    studentId: leave.studentId,
    name: row.name,
    nim: row.nim,
    room: roomWords(dorm, row.room),
    decision,
    warnings: warningsOf({ ...leave, ...span }, now),
    departure: departure ? departureCardOf(departure) : null,
    report: reportOf(latest, leave.endsAt),
    isOut: isOut(leave, waiting !== undefined, now),
    isLate: isLateReturn(leave, waiting?.report ?? null, now),
    returned: returnedOf(row),
    specialReason: leave.specialReason,
    recommendations: reports.recommendations.get(leave.id) ?? [],
  };
}

/** The cards of these rows, with one read of each thing they show. */
async function cardsOf(
  db: Database,
  rows: PageRow[],
  now: Date,
): Promise<LeaveCard[]> {
  const ids = rows.map((row) => row.leave.id);
  const [activities, returns, departures, recommendations, extensions] =
    await Promise.all([
      readRowsFor(db, rows),
      readLatestReports(db, ids),
      readDepartures(db, ids),
      readRecommendations(db, ids),
      readExtensions(db, ids),
    ]);
  const reports = { returns, departures, recommendations, extensions };
  return rows.map((row) => cardOf(row, activities, reports, now));
}

/**
 * The card of one leave as `readLeaveBoard` gives it, or null when it is
 * not among those `visible` holds.
 */
export async function readLeaveCard(
  db: Database,
  visible: SQL,
  leaveId: string,
  now: Date,
  attachments?: SQL | null,
): Promise<LeaveCard | null> {
  const dormDay = await readDormDay(db, campusDay(now));
  const rows = await readPage(
    db,
    and(visible, eq(dormLeaves.id, leaveId)),
    EVERY_LEAVE,
    dormInSql(dormDay),
    1,
    attachments,
  );
  const [card] = await cardsOf(db, rows, now);
  return card ?? null;
}

/**
 * Perizinan asrama as staff see it, among the students `visible` holds:
 * for Ketua Program Studi those of their own program only. The numbers
 * above the list, and one page of the
 * cards that match the filters, each with where the student lives today,
 * for ITMK the activities of their dorm it covers, and for the other
 * kinds the report of leaving and the latest report of a return with
 * who checked it, its recommendations and its extensions. A fixed number
 * of reads, however many requests there are. Whether the account may
 * read them is checked by the caller. A card shows Lampiran only for the
 * requests `attachments` holds, when it is given.
 */
export async function readLeaveBoard(
  db: Database,
  visible: SQL,
  filters: LeaveFilters,
  page: number,
  now: Date,
  attachments?: SQL | null,
): Promise<LeaveBoard> {
  const condition = matching(filters, visible, now);
  const [counts, total, dormDay] = await Promise.all([
    readCounts(db, visible, now),
    countWhere(db, condition),
    readDormDay(db, campusDay(now)),
  ]);
  const shownPage = pageWithin(page, total, LEAVE_CARDS_PAGE_SIZE);
  const dorm = dormInSql(dormDay);
  const rows = await readPage(
    db,
    condition,
    filters,
    dorm,
    shownPage,
    attachments,
  );
  return {
    counts,
    list: {
      cards: await cardsOf(db, rows, now),
      matching: total,
      page: shownPage,
    },
    asOf: campusTimeOf(now),
  };
}
