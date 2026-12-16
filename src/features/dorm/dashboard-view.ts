import { type SQL, sql } from "drizzle-orm";
import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { dormInSql, livesInAny } from "@/dorms/resident-condition";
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
import { type DashboardShared, shareDashboardReads } from "./dashboard-shared";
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

/** The students of `students` who live in one of the dorms `inDorms` holds. */
function narrowed(students: SQL, inDorms: SQL): SQL {
  return sql`(${students} and ${inDorms})`;
}

/**
 * Dashboard asrama at a moment, among the students the account may see
 * who live in one of `dorms` today, with one page of Kehadiran kegiatan,
 * of the activities for those dorms. Every number is counted from the
 * records each time: nothing is kept for it. A fixed number of reads,
 * however many activities there are. The reads `shared` holds are
 * those the opening shares with the other panels.
 */
export async function loadDashboard(
  db: Database,
  reader: DashboardReader,
  moment: Date,
  page = 1,
  dorms: readonly DormId[] = DORM_IDS,
  shared: DashboardShared = shareDashboardReads(db, moment),
): Promise<DashboardView> {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  const days = daysShown(now.day);
  const dormDay = await shared.dormDay();
  const inDorms = livesInAny(dorms, dormDay);
  const visible = narrowed(reader.visible, inDorms);
  const namesVisible =
    reader.namesVisible === null
      ? null
      : narrowed(reader.namesVisible, inDorms);
  const [residentGroups, leave, monthLeave, rows, counts] = await Promise.all([
    countGroupsBy(db, visible, dormInSql(dormDay)),
    readLeaveNumbers(db, visible, moment),
    readMonthLeave(db, visible, moment),
    // Every dorm's: an activity filled by floor is for Dana
    // Rakca and Cipta Bakti whatever its Peserta, so it is told below.
    readActivityRows(db, [...DORM_IDS], days.first, days.last),
    readAnnouncedCounts(db, days),
  ]);
  const forDorms = rows.filter((row) => reachesAny(row, dorms));
  const lines = linesOf(forDorms, counts, now);
  const [counted, out] = await Promise.all([
    readCountMarks(db, lines, days, visible, dormDay),
    namesVisible === null
      ? null
      : readOutList(db, namesVisible, moment, dormDay),
  ]);
  const { groups, changed } = counted;
  return {
    today: now.day,
    residents: residentsByDormOf(residentGroups),
    leave,
    overall: overallAttendance(lines, groups, changed),
    activities: pageOfLines(lines, page, counted, residentGroups),
    byOrganiser: attendanceByOrganiser(lines, groups, changed),
    byDorm: attendanceByDorm(lines, groups, changed),
    monthLeave,
    out,
  };
}
