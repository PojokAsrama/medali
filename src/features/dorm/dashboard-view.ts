import { type SQL, sql } from "drizzle-orm";
import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { PAGE_SIZE, pageWithin } from "@/ui/list-pages";
import {
  type ResidentGroup,
  type ResidentsByDorm,
  reachesAny,
  residentsByDormOf,
} from "./activity-audience";
import type { Organiser } from "./activity-ids";
import { readAnnouncedCounts, readCountMarks } from "./dashboard-attendance";
import {
  type LeaveByKind,
  type LeaveNumbers,
  type OutList,
  readLeaveNumbers,
  readMonthLeave,
  readOutList,
} from "./dashboard-leave";
import {
  type ActivityLine,
  attendanceByDorm,
  attendanceByOrganiser,
  type CountedAttendance,
  daysShown,
  linesOf,
  overallAttendance,
  type ShownLine,
  shownLineOf,
} from "./dashboard-lines";
import {
  type DashboardShared,
  once,
  shareDashboardReads,
} from "./dashboard-shared";
import type { Attendance, Changed, MarkGroup } from "./dashboard-tally";
import { readActivityRows } from "./leave-store";
import { countGroupsBy } from "./resident-counts";

/** One page of Kehadiran kegiatan, and how many lines it has in all. */
export interface LinePage {
  lines: ShownLine[];
  matching: number;
  /** The page shown: the one asked for, or the last one there is. */
  page: number;
}

/** What Dashboard asrama shows. */
export interface DashboardView {
  /** Today on campus. */
  today: string;
  /** The residents of each dorm today. */
  residents: ResidentsByDorm;
  leave: LeaveNumbers;
  /** Kehadiran 7 hari terakhir. */
  overall: CountedAttendance;
  activities: LinePage;
  /** Kehadiran per penanggung jawab. */
  byOrganiser: Record<Organiser, CountedAttendance>;
  /** Kehadiran per asrama. */
  byDorm: Record<DormId, Attendance>;
  /** Perizinan bulan ini. */
  monthLeave: LeaveByKind;
  /** Who is out of the dorm, for an account that may see their names; null otherwise. */
  out: OutList | null;
}

/** Who reads Dashboard asrama. */
export interface DashboardReader {
  /** The students whose numbers the account may see. */
  visible: SQL;
  /**
   * The students whose names, Tujuan and rooms the account may see among
   * those out of the dorm, or null for an account without the right: then
   * none of them is read.
   */
  namesVisible: SQL | null;
}

function pageOfLines(
  lines: ActivityLine[],
  page: number,
  counted: { groups: MarkGroup[]; changed: Changed[] },
  residents: readonly ResidentGroup[],
): LinePage {
  const shownPage = pageWithin(page, lines.length);
  const start = (shownPage - 1) * PAGE_SIZE;
  const { groups, changed } = counted;
  return {
    lines: lines
      .slice(start, start + PAGE_SIZE)
      .map((line) => shownLineOf(line, groups, changed, residents)),
    matching: lines.length,
    page: shownPage,
  };
}

/** The students of `students` who are among the residents found. */
function narrowed(students: SQL, residents: SQL): SQL {
  return sql`(${students} and ${residents})`;
}

/** The lines of Kehadiran kegiatan, with the marks of their counts added up. */
export interface CountedLines {
  lines: ActivityLine[];
  counted: { groups: MarkGroup[]; changed: Changed[] };
}

/**
 * The reads of Dashboard asrama for one opening, among the students the
 * account may see who live in one of the chosen dorms today. Each is
 * asked the first time a panel needs it, and never again, so panels
 * that show the same numbers share one read.
 */
export interface DashboardReads {
  /** Today on campus. */
  today: string;
  residents: () => Promise<ResidentGroup[]>;
  leave: () => Promise<LeaveNumbers>;
  monthLeave: () => Promise<LeaveByKind>;
  /** Kehadiran kegiatan of today and the 7 days before. */
  lines: () => Promise<CountedLines>;
  /** Who is out of the dorm, for an account that may see their names; null otherwise. */
  out: () => Promise<OutList | null>;
}

/**
 * The reads of Dashboard asrama at a moment, of the activities for
 * `dorms` and the residents `shared` finds in them. Every number is
 * counted from the records each time: nothing is kept for it. A fixed
 * number of reads, however many activities there are.
 */
export function dashboardReads(
  db: Database,
  reader: DashboardReader,
  moment: Date,
  dorms: readonly DormId[],
  shared: DashboardShared,
): DashboardReads {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  const days = daysShown(now.day);
  const visible = async () =>
    narrowed(reader.visible, (await shared.residents()).among);
  return {
    today: now.day,
    residents: once(async () => {
      const found = await shared.residents();
      return countGroupsBy(db, await visible(), found.dorm);
    }),
    leave: once(async () => readLeaveNumbers(db, await visible(), moment)),
    monthLeave: once(async () => readMonthLeave(db, await visible(), moment)),
    lines: once(async () => {
      const [rows, counts, found] = await Promise.all([
        // Every dorm's: an activity filled by floor is for Dana
        // Rakca and Cipta Bakti whatever its Peserta, so it is told below.
        readActivityRows(db, [...DORM_IDS], days.first, days.last),
        readAnnouncedCounts(db, days),
        shared.residents(),
      ]);
      const forDorms = rows.filter((row) => reachesAny(row, dorms));
      const lines = linesOf(forDorms, counts, now);
      const seen = narrowed(reader.visible, found.among);
      const counted = await readCountMarks(db, lines, days, seen, found.dorm);
      return { lines, counted };
    }),
    out: once(async () => {
      if (reader.namesVisible === null) return null;
      const found = await shared.residents();
      const seen = narrowed(reader.namesVisible, found.among);
      return readOutList(db, seen, moment, found.dorm);
    }),
  };
}

/** Kehadiran of the lines: in all, per penanggung jawab and per asrama. */
export function attendanceOf({ lines, counted }: CountedLines) {
  const { groups, changed } = counted;
  return {
    overall: overallAttendance(lines, groups, changed),
    byOrganiser: attendanceByOrganiser(lines, groups, changed),
    byDorm: attendanceByDorm(lines, groups, changed),
  };
}

/** One page of Kehadiran kegiatan, its Peserta counted among `residents`. */
export function linePageOf(
  { lines, counted }: CountedLines,
  page: number,
  residents: readonly ResidentGroup[],
): LinePage {
  return pageOfLines(lines, page, counted, residents);
}

/**
 * Dashboard asrama at a moment, among the students the account may see
 * who live in one of `dorms` today, with one page of Kehadiran kegiatan,
 * of the activities for those dorms, every panel at once. The page
 * shows each panel on its own; this is the way in for the checks, built
 * from the same reads. The reads `shared` holds are those the opening
 * shares with the other panels.
 */
export async function loadDashboard(
  db: Database,
  reader: DashboardReader,
  moment: Date,
  page = 1,
  dorms: readonly DormId[] = DORM_IDS,
  shared: DashboardShared = shareDashboardReads(db, moment, dorms),
): Promise<DashboardView> {
  const reads = dashboardReads(db, reader, moment, dorms, shared);
  const [residentGroups, leave, monthLeave, counted, out] = await Promise.all([
    reads.residents(),
    reads.leave(),
    reads.monthLeave(),
    reads.lines(),
    reads.out(),
  ]);
  return {
    today: reads.today,
    residents: residentsByDormOf(residentGroups),
    leave,
    ...attendanceOf(counted),
    activities: linePageOf(counted, page, residentGroups),
    monthLeave,
    out,
  };
}
