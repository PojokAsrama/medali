import { and, eq, type SQL, sql } from "drizzle-orm";
import {
  type AccountForAccess,
  may,
  type RowLimit,
  rowLimitForAction,
} from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import type { FitnessLimits } from "@/health-notes/fitness-ids";
import {
  readSickList,
  readSickNumbers,
  type SickList,
  type SickParts,
  sickParts,
} from "@/health-notes/sick-list";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import type { CareRoom } from "./care-room-ids";
import { readCareRooms, readRoomsOf } from "./care-rooms";
import type { DormHealthParams } from "./dorm-health-address";
import { type HealthCounts, healthCounts } from "./dorm-health-counts";
import type { DormHealthStatus } from "./dorm-health-status-ids";
import {
  inCareSql,
  readStatusesOf,
  statusFilterSql,
} from "./dorm-health-statuses";
import type { MentalHealthMark } from "./mental-health-mark-ids";
import {
  type MarkCounts,
  markedSql,
  markReachOf,
  readMarkCounts,
  readMarksOf,
} from "./mental-health-marks";

/** What the list holds of the marks "Potensi kesehatan mental". */
export interface DormHealthMarks {
  counts: MarkCounts;
  /** The marks of the residents on the page, by student. */
  byStudent: Record<string, MentalHealthMark>;
}

/** The list "Mahasiswa asrama yang sakit", with whose residents it holds. */
export interface DormHealthList {
  list: SickList;
  /** The row limit the list was read with, which its numbers' hint names. */
  reach: RowLimit;
  /** Null for an account that may not read marks: it is told nothing of them. */
  marks: DormHealthMarks | null;
  /** "Status" of the residents on the page, by student; none yet is left out. */
  statuses: Record<string, DormHealthStatus>;
  /** The room of the residents on the page in Isolasi Asrama, by student. */
  roomOf: Record<string, CareRoom>;
  /** The rooms on the list, offered with "Status". */
  rooms: CareRoom[];
  /** Whether the account may change a status, and so is offered the choice. */
  changesStatus: boolean;
  /** Whether the account may remove a resident's notes, and so is offered "Hapus". */
  removesNotes: boolean;
}

/** The list's parts with the students `also` lets through listed too. */
function withAlso(parts: SickParts, also: SQL): SickParts {
  return { ...parts, listed: sql`(${parts.listed} or ${also})` };
}

/**
 * The parts of a read of residents on a day: none live in the dorm while
 * no period runs. A resident whose status is not yet Sembuh is listed
 * whatever their notes and test say, so the status can still be ended.
 */
export async function residentParts(
  db: Database,
  limits: FitnessLimits,
  today: string,
): Promise<SickParts> {
  const cohorts = await readDormDay(db, today);
  return withAlso(sickParts(db, limits, cohorts), inCareSql());
}

/** The Aktif residents a row limit lets through. */
export function residentsIn(
  parts: Pick<SickParts, "dorm">,
  reach: RowLimit,
): SQL | undefined {
  return and(visibleTo(reach), ACTIVE_MEMBER, sql`${parts.dorm} is not null`);
}

function dormOf(parts: SickParts, params: DormHealthParams): SQL | undefined {
  if (params.dorm === "all") return undefined;
  return sql`${parts.dorm} = ${params.dorm}`;
}

/** What the filters by dorm and by status narrow the list to. */
function narrowedBy(
  parts: SickParts,
  params: DormHealthParams,
): SQL | undefined {
  return and(dormOf(parts, params), statusFilterSql(params.status));
}

/** The list as read, before what the account may change on it is added. */
type ListRead = Omit<
  DormHealthList,
  "changesStatus" | "removesNotes" | "roomOf" | "rooms"
>;

/** The numbers of the residents' health for a numbers-only role. */
export interface DormHealthNumbersOnly {
  counts: HealthCounts;
  /** The row limit the numbers were read with, which their hint names. */
  reach: RowLimit;
}

/**
 * The numbers of the residents' health, for an account with the right
 * to the numbers alone, Direktur and Ketua Program Studi: of the Aktif
 * residents it may see by that right, Ketua Program Studi their own
 * program only, held back as healthCounts says. No name, illness or note
 * is read. Null, with nothing read, for any other account.
 */
export async function readDormHealthNumbers(
  db: Database,
  actor: AccountForAccess,
  limits: FitnessLimits,
  today: string,
): Promise<DormHealthNumbersOnly | null> {
  if (!may(actor.roles, "view_dorm_health_numbers")) return null;
  const reach = rowLimitForAction(actor, "view_dorm_health_numbers");
  const parts = await residentParts(db, limits, today);
  const numbers = await readSickNumbers(db, parts, residentsIn(parts, reach));
  return { counts: healthCounts(numbers), reach };
}

/** The residents with a mark the account may read, which the list holds too. */
function shownMarks(markReach: SQL): SQL {
  return sql`(${markedSql()} and ${markReach})`;
}

/**
 * The name of a resident "Mahasiswa asrama yang sakit" holds for an
 * account by the rows of `reach`, as the account's list holds them: an
 * Aktif resident with an illness history, a note with a category of its
 * own, Perlu tindak lanjut medis, a status not yet Sembuh, or a mark the
 * account may read. Null for any other student. The caller checks the
 * account's right.
 */
export async function listedResidentName(
  db: Database,
  actor: AccountForAccess,
  reach: RowLimit,
  studentId: string,
  limits: FitnessLimits,
  today: string,
): Promise<string | null> {
  const unmarked = await residentParts(db, limits, today);
  const markReach = markReachOf(actor);
  const parts =
    markReach === null ? unmarked : withAlso(unmarked, shownMarks(markReach));
  const [found] = await db
    .select({ name: students.name })
    .from(students)
    .leftJoin(parts.latest, eq(parts.latest.studentId, students.id))
    .leftJoin(parts.note, eq(parts.note.studentId, students.id))
    .where(
      and(eq(students.id, studentId), residentsIn(parts, reach), parts.listed),
    );
  return found?.name ?? null;
}

function idsOf(list: SickList): string[] {
  return list.rows.map((row) => row.id);
}

/**
 * The list for an account without the right to read marks: nothing of a
 * mark is read, counted, filtered or listed.
 */
async function readUnmarkedList(
  db: Database,
  parts: SickParts,
  reach: RowLimit,
  params: DormHealthParams,
  limits: FitnessLimits,
): Promise<ListRead> {
  const seen = residentsIn(parts, reach);
  const narrowed = narrowedBy(parts, params);
  const list = await readSickList(db, parts, seen, narrowed, params, limits);
  const statuses = await readStatusesOf(db, idsOf(list));
  return { list, reach, marks: null, statuses };
}

/**
 * The list for an account that reads marks: a resident with a mark the
 * account may read is listed and counted even with nothing else, and
 * may be filtered by it.
 */
async function readMarkedList(
  db: Database,
  unmarked: SickParts,
  reach: RowLimit,
  markReach: SQL,
  params: DormHealthParams,
  limits: FitnessLimits,
): Promise<ListRead> {
  const shown = shownMarks(markReach);
  const parts = withAlso(unmarked, shown);
  const seen = residentsIn(parts, reach);
  const narrowed = and(
    narrowedBy(parts, params),
    params.markOnly ? shown : undefined,
  );
  const [list, counts] = await Promise.all([
    readSickList(db, parts, seen, narrowed, params, limits),
    readMarkCounts(db, seen, markReach),
  ]);
  const ids = idsOf(list);
  const [byStudent, statuses] = await Promise.all([
    readMarksOf(db, ids, markReach),
    readStatusesOf(db, ids),
  ]);
  return { list, reach, marks: { counts, byStudent }, statuses };
}

/**
 * "Mahasiswa asrama yang sakit", for an account with the right to read
 * it: the four numbers of the Aktif residents it may see by that right,
 * Pengasuh their own mentees only, and one page of those with an illness
 * history, a note with a category of its own, Perlu tindak lanjut medis,
 * or a status not yet Sembuh, that match the search and the filters.
 * For an account that may read marks, also those with a mark it may read,
 * Pengasuh their own mentees' only, with the number of marks and each
 * mark. Each row's "Status", whether the account may change it, and
 * whether it may remove a resident's notes. Null, with nothing read, for
 * any other account.
 */
export async function readDormHealthList(
  db: Database,
  actor: AccountForAccess,
  params: DormHealthParams,
  limits: FitnessLimits,
  today: string,
): Promise<DormHealthList | null> {
  if (!may(actor.roles, "view_dorm_health_notes")) return null;
  const reach = rowLimitForAction(actor, "view_dorm_health_notes");
  const parts = await residentParts(db, limits, today);
  const markReach = markReachOf(actor);
  const found =
    markReach === null
      ? await readUnmarkedList(db, parts, reach, params, limits)
      : await readMarkedList(db, parts, reach, markReach, params, limits);
  const [roomOf, rooms] = await Promise.all([
    readRoomsOf(db, idsOf(found.list)),
    readCareRooms(db),
  ]);
  const changesStatus = may(actor.roles, "change_dorm_health_status");
  const removesNotes = may(actor.roles, "remove_dorm_health_notes");
  return { ...found, roomOf, rooms, changesStatus, removesNotes };
}
