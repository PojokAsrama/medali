import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import type { Database } from "@/db/connect";
import { containsPattern } from "@/db/contains-pattern";
import { dormCareRooms, healthNotes, students } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import { dormInSql } from "@/dorms/resident-condition";
import type { HealthNote } from "@/health-notes/health-ids";
import { readNotesById } from "@/health-notes/health-notes-read";
import { pageWithin } from "@/ui/list-pages";
import type { CareHistoryParams } from "./care-history-address";
import type { CareRoom } from "./care-room-ids";
import { type CareStays, careStays, isStay } from "./care-stays";
import { residentsIn } from "./dorm-health";
import type { DormHealthStatus } from "./dorm-health-status-ids";

export const CARE_PAGE_SIZE = 25;

/** One stay of "Riwayat perawatan". */
export interface CareStay {
  id: string;
  name: string;
  nim: string;
  status: DormHealthStatus;
  room: Omit<CareRoom, "id"> | null;
  startedAt: Date;
  /** Null while the resident is still cared for there. */
  endedAt: Date | null;
  /** The note saved last of those dated on or before the end, or null. */
  note: HealthNote | null;
}

export interface CareHistory {
  rows: CareStay[];
  /** How many stays the search and the filter let through, on every page. */
  matching: number;
  /** The page shown, the last one when the address asked for more. */
  page: number;
}

/** The place filter: a difabel room is a place of its own, apart from Isolasi Asrama. */
function atPlace(stays: CareStays, place: CareHistoryParams["place"]) {
  if (place === "all") return undefined;
  const isAccessible = sql`${dormCareRooms.kind} is not distinct from 'accessible'`;
  if (place === "accessible_room") return isAccessible;
  return and(sql`${stays.status} = ${place}`, sql`not (${isAccessible})`);
}

function namedLike(query: string): SQL | undefined {
  if (query === "") return undefined;
  const pattern = containsPattern(query);
  return or(ilike(students.name, pattern), ilike(students.nim, pattern));
}

/**
 * The note a stay is shown with: of those dated on or before its end, the
 * one saved last, so a correction wins here as it does in the list.
 */
function noteIdOf(stays: CareStays): SQL<string | null> {
  return sql<string | null>`(
    select ${healthNotes.id} from ${healthNotes}
    where ${healthNotes.studentId} = ${stays.studentId}
      and ${healthNotes.removedAt} is null
      and ${healthNotes.examinedOn} <= coalesce(
        (${stays.endedAt} at time zone 'Asia/Jakarta')::date, 'infinity'::date
      )
    order by ${healthNotes.savedAt} desc, ${healthNotes.id} desc
    limit 1
  )`;
}

async function readRows(
  db: Database,
  stays: CareStays,
  where: SQL | undefined,
  page: number,
): Promise<CareStay[]> {
  const rows = await db
    .select({
      id: stays.id,
      name: students.name,
      nim: students.nim,
      status: stays.status,
      roomName: dormCareRooms.name,
      roomKind: dormCareRooms.kind,
      startedAt: stays.startedAt,
      endedAt: stays.endedAt,
      noteId: noteIdOf(stays),
    })
    .from(stays)
    .innerJoin(students, eq(students.id, stays.studentId))
    .leftJoin(dormCareRooms, eq(dormCareRooms.id, stays.roomId))
    .where(where)
    .orderBy(desc(stays.startedAt), asc(students.name), asc(stays.id))
    .limit(CARE_PAGE_SIZE)
    .offset((page - 1) * CARE_PAGE_SIZE);
  const noteIds = rows.flatMap((row) => (row.noteId ? [row.noteId] : []));
  const notes = await readNotesById(db, noteIds);
  return rows.map(({ status, roomName, roomKind, noteId, ...row }) => {
    if (status === null) throw new Error("A stay has no status.");
    const room =
      roomName === null || roomKind === null
        ? null
        : { name: roomName, kind: roomKind };
    const note = noteId === null ? null : (notes.get(noteId) ?? null);
    return { ...row, status, room, note };
  });
}

/**
 * "Riwayat perawatan", for an account with the right to read the list of
 * sick residents, and of the same residents: every stay of the Aktif
 * residents it may see, also of those who are Sembuh, the newest first,
 * one page of those the search and the filter let through. Null, with
 * nothing read, for any other account.
 */
export async function readCareHistory(
  db: Database,
  actor: AccountForAccess,
  params: CareHistoryParams,
  today: string,
): Promise<CareHistory | null> {
  if (!may(actor.roles, "view_dorm_health_notes")) return null;
  const reach = rowLimitForAction(actor, "view_dorm_health_notes");
  const dorm = dormInSql(await readDormDay(db, today));
  const stays = careStays(db, undefined);
  const where = and(
    isStay(stays),
    residentsIn({ dorm }, reach),
    atPlace(stays, params.place),
    namedLike(params.query),
  );
  const [found] = await db
    .select({ matching: count() })
    .from(stays)
    .innerJoin(students, eq(students.id, stays.studentId))
    .leftJoin(dormCareRooms, eq(dormCareRooms.id, stays.roomId))
    .where(where);
  const matching = found?.matching ?? 0;
  const page = pageWithin(params.page, matching, CARE_PAGE_SIZE);
  return { rows: await readRows(db, stays, where, page), matching, page };
}
