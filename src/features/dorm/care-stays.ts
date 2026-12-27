import { and, eq, isNull, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "@/db/connect";
import { dormHealthStatusChanges } from "@/db/schema";

/** A status replaced sooner than this was a wrong choice, and is no stay. */
const WRONG_CHOICE_MINUTES = 10;

const REMOVAL_NAME = "removal";
const removal = alias(dormHealthStatusChanges, REMOVAL_NAME);

/** The last "Hapus" of the student: what was logged up to then is not shown. */
const LAST_REMOVAL = sql`(
  select max(${removal.changedAt})
  from ${dormHealthStatusChanges} as ${sql.identifier(REMOVAL_NAME)}
  where ${removal.studentId} = ${dormHealthStatusChanges.studentId}
    and ${removal.statusAfter} is null
)`;

/** Each logged status since the last removal, with when it was replaced. */
function loggedStatuses(db: Database, whose: SQL | undefined) {
  const { id, studentId, statusAfter, roomAfter, changedAt } =
    dormHealthStatusChanges;
  return db
    .select({
      id,
      studentId,
      status: statusAfter,
      roomId: roomAfter,
      startedAt: changedAt,
      replacedAt: sql`lead(${changedAt}) over (
        partition by ${studentId} order by ${changedAt}, ${id}
      )`.as("replaced_at"),
    })
    .from(dormHealthStatusChanges)
    .where(
      and(
        whose,
        sql`${changedAt} > coalesce(${LAST_REMOVAL}, '-infinity'::timestamptz)`,
      ),
    )
    .as("logged_statuses");
}

/**
 * The statuses that stood, wrong choices left out, each with the one
 * that stood before it.
 */
function standingStatuses(db: Database, whose: SQL | undefined) {
  const logged = loggedStatuses(db, whose);
  const earlier = sql`over (
    partition by ${logged.studentId} order by ${logged.startedAt}, ${logged.id}
  )`;
  return db
    .select({
      id: logged.id,
      studentId: logged.studentId,
      status: logged.status,
      roomId: logged.roomId,
      startedAt: logged.startedAt,
      statusBefore: sql`lag(${logged.status}) ${earlier}`.as("status_before"),
      roomBefore: sql`lag(${logged.roomId}) ${earlier}`.as("room_before"),
    })
    .from(logged)
    .where(
      or(
        isNull(logged.replacedAt),
        sql`${logged.replacedAt} - ${logged.startedAt} >= make_interval(mins => ${sql.raw(String(WRONG_CHOICE_MINUTES))})`,
      ),
    )
    .as("standing_statuses");
}

/**
 * Where each student was cared for, from the log of "Status", as a table
 * to join students to: the status, the room, when it began, and when it
 * ended or null while it lasts. A stay ends when another status or room
 * begins. A status replaced within 10 minutes is left out, and what
 * stood on both sides of it is one stay. What was logged up to the last
 * "Hapus" is left out. Sembuh is a row here too: it ends a stay, and the
 * reader leaves it out with `isStay`. `whose` narrows the log by its
 * student; the caller decides whose rows the account may read.
 */
export function careStays(db: Database, whose: SQL | undefined) {
  const standing = standingStatuses(db, whose);
  return db
    .select({
      id: standing.id,
      studentId: standing.studentId,
      status: standing.status,
      roomId: standing.roomId,
      startedAt: standing.startedAt,
      endedAt: sql<Date | null>`lead(${standing.startedAt}) over (
        partition by ${standing.studentId}
        order by ${standing.startedAt}, ${standing.id}
      )`
        .mapWith(dormHealthStatusChanges.changedAt)
        .as("ended_at"),
    })
    .from(standing)
    .where(
      sql`(${standing.status}, ${standing.roomId}) is distinct from (${standing.statusBefore}, ${standing.roomBefore})`,
    )
    .as("care_stays");
}

export type CareStays = ReturnType<typeof careStays>;

/** The rows of `careStays` that are a stay: every status but Sembuh. */
export function isStay(stays: CareStays): SQL {
  return sql`${stays.status} <> 'recovered'`;
}

/** The logged changes of the students a query of student ids gives. */
export function logOfStudentsIn(ids: SQL): SQL {
  return sql`${dormHealthStatusChanges.studentId} in ${ids}`;
}

/** The logged changes of one student. */
export function logOfStudent(studentId: string): SQL {
  return eq(dormHealthStatusChanges.studentId, studentId);
}
