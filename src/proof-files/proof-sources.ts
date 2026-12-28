import { type SQL, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import {
  activityAttendances,
  activityClarifications,
  activitySchedules,
  dormClarifications,
  dormCleaningDuties,
  dormCleaningPhotos,
  dormDamagePhotos,
  dormDamageReports,
  dormReturnReports,
  dormViolationAppeals,
  sikuRequestPhotos,
  sikuRequests,
} from "@/db/schema";
import type { ProofKind } from "./proof-kinds";

/**
 * Where one kind of proof file is kept: the table whose rows hold the
 * place of the file and its removal mark, and how a row gives the status
 * of its record and when the file was sent.
 */
export interface ProofSource {
  kind: ProofKind;
  table: PgTable;
  id: PgColumn;
  /** Every place a row keeps a copy of its file; all go together. */
  keys: readonly [PgColumn, ...PgColumn[]];
  removedAt: PgColumn;
  /** The status of the record, as text. */
  status: SQL<string>;
  sentAt: PgColumn | SQL;
  /**
   * Whether the record belongs to a schedule removed with "Hapus jadwal":
   * nobody can decide it any more. Always false for kinds with no schedule.
   */
  isScheduleRemoved: SQL<boolean>;
}

/** A SIKU photo row takes its status and its time sent from its request. */
function ofSikuRequest(column: PgColumn): SQL {
  return sql`(select ${column} from ${sikuRequests} where ${sikuRequests.id} = ${sikuRequestPhotos.requestId})`;
}

function isRemovedSchedule(scheduleId: PgColumn): SQL<boolean> {
  return sql<boolean>`exists (select 1 from ${activitySchedules} where ${activitySchedules.id} = ${scheduleId} and ${activitySchedules.deletedAt} is not null)`;
}

/** A cleaning photo takes its status from its duty. */
function ofCleaningDuty(column: PgColumn): SQL {
  return sql`(select ${column} from ${dormCleaningDuties} where ${dormCleaningDuties.id} = ${dormCleaningPhotos.dutyId})`;
}

/** A damage or repair photo takes its status from its report. */
function ofDamageReport(column: PgColumn): SQL {
  return sql`(select ${column} from ${dormDamageReports} where ${dormDamageReports.id} = ${dormDamagePhotos.reportId})`;
}

/** Cast, as Postgres refuses a bare constant in GROUP BY. */
const NO_SCHEDULE = sql<boolean>`false::boolean`;

export const PROOF_SOURCES: Record<ProofKind, ProofSource> = {
  attendance_photo: {
    kind: "attendance_photo",
    table: activityAttendances,
    id: activityAttendances.id,
    keys: [activityAttendances.photoKey],
    removedAt: activityAttendances.fileRemovedAt,
    status: sql<string>`${activityAttendances.status}::text`,
    sentAt: activityAttendances.sentAt,
    isScheduleRemoved: isRemovedSchedule(activityAttendances.scheduleId),
  },
  siku_photo: {
    kind: "siku_photo",
    table: sikuRequestPhotos,
    id: sikuRequestPhotos.id,
    keys: [sikuRequestPhotos.photoKey, sikuRequestPhotos.thumbKey],
    removedAt: sikuRequestPhotos.fileRemovedAt,
    status: sql<string>`${ofSikuRequest(sikuRequests.status)}::text`,
    sentAt: ofSikuRequest(sikuRequests.sentAt),
    isScheduleRemoved: NO_SCHEDULE,
  },
  return_photo: {
    kind: "return_photo",
    table: dormReturnReports,
    id: dormReturnReports.id,
    keys: [dormReturnReports.photoKey],
    removedAt: dormReturnReports.fileRemovedAt,
    status: sql<string>`${dormReturnReports.status}::text`,
    sentAt: dormReturnReports.sentAt,
    isScheduleRemoved: NO_SCHEDULE,
  },
  activity_clarification: {
    kind: "activity_clarification",
    table: activityClarifications,
    id: activityClarifications.id,
    keys: [activityClarifications.fileKey],
    removedAt: activityClarifications.fileRemovedAt,
    status: sql<string>`${activityClarifications.status}::text`,
    sentAt: activityClarifications.sentAt,
    isScheduleRemoved: isRemovedSchedule(activityClarifications.scheduleId),
  },
  dorm_clarification: {
    kind: "dorm_clarification",
    table: dormClarifications,
    id: dormClarifications.id,
    keys: [dormClarifications.fileKey],
    removedAt: dormClarifications.fileRemovedAt,
    status: sql<string>`${dormClarifications.status}::text`,
    sentAt: dormClarifications.sentAt,
    isScheduleRemoved: NO_SCHEDULE,
  },
  appeal_proof: {
    kind: "appeal_proof",
    table: dormViolationAppeals,
    id: dormViolationAppeals.id,
    keys: [dormViolationAppeals.fileKey],
    removedAt: dormViolationAppeals.fileRemovedAt,
    status: sql<string>`${dormViolationAppeals.status}::text`,
    sentAt: dormViolationAppeals.sentAt,
    isScheduleRemoved: NO_SCHEDULE,
  },
  cleaning_photo: {
    kind: "cleaning_photo",
    table: dormCleaningPhotos,
    id: dormCleaningPhotos.id,
    keys: [dormCleaningPhotos.photoKey],
    removedAt: dormCleaningPhotos.fileRemovedAt,
    status: sql<string>`${ofCleaningDuty(dormCleaningDuties.status)}::text`,
    sentAt: dormCleaningPhotos.sentAt,
    isScheduleRemoved: NO_SCHEDULE,
  },
  damage_photo: {
    kind: "damage_photo",
    table: dormDamagePhotos,
    id: dormDamagePhotos.id,
    keys: [dormDamagePhotos.photoKey],
    removedAt: dormDamagePhotos.fileRemovedAt,
    status: sql<string>`${ofDamageReport(dormDamageReports.status)}::text`,
    sentAt: dormDamagePhotos.sentAt,
    isScheduleRemoved: NO_SCHEDULE,
  },
};

/** The campus day a moment falls on, as year-month-day; null for none. */
export function campusDayOf(at: PgColumn | SQL): SQL<string | null> {
  return sql<
    string | null
  >`to_char(${at} at time zone 'Asia/Jakarta', 'YYYY-MM-DD')`;
}

/** Whether a row still keeps its file: its copies are kept or gone together. */
export function keepsFile(source: ProofSource): SQL {
  return sql`${source.keys[0]} is not null`;
}
