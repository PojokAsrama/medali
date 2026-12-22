import { and, asc, eq, gte, inArray, isNull, lt, ne, or } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { mayRead, type OutsideRead } from "@/auth/outside-readers";
import type { Database } from "@/db/connect";
import { dormHealthStatuses, dormLeaves, students } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import { DORM_IDS } from "@/dorms/dorms";
import { type DormDay, livesInAny } from "@/dorms/resident-condition";
import type { DormHealthStatus } from "./dorm-health-status-ids";
import { APPROVED_STATUSES, type LeaveKind } from "./leave-ids";

/*
 * What the BAM web reads, in the names of `docs/BAM-READING.md`. Only the
 * columns named here leave the app: a new one needs a spec.
 */

/** How many days before and after today the answer reaches. */
const DAYS_AROUND = 7;

/**
 * Leave that starts longer before the first day is left out, so a read
 * never walks through the leave of past years. Leave lasts at most 30
 * days, so only a return many weeks late falls outside.
 */
const LONGEST_SINCE_START = 60;

const CAMPUS_OFFSET = "+07:00";
const CAMPUS_OFFSET_MS = 7 * 60 * 60 * 1000;

const KIND_NAMES: Record<LeaveKind, string> = {
  outing: "pesiar",
  skip_activities: "itmk",
  special: "khusus",
};

const HEALTH_NAMES: Record<DormHealthStatus, string> = {
  recovered: "sembuh",
  self_care: "rawat_mandiri",
  dorm_isolation: "isolasi_asrama",
  clinic_isolation: "isolasi_poliklinik",
  health_centre_inpatient: "rawat_inap_puskesmas",
  hospital_inpatient: "rawat_inap_rumah_sakit",
};

export interface BamLeave {
  id: string;
  nim: string;
  jenis: string;
  mulai: string;
  selesai: string;
  status: "disetujui" | "selesai";
  kembali: string | null;
}

export interface BamHealth {
  nim: string;
  status: string;
  sejak: string;
}

export interface BamState {
  versi: 1;
  rentang: { dari: string; sampai: string };
  izin: BamLeave[];
  sakit: BamHealth[];
}

/** A moment in campus time, such as 2027-01-11T09:00:00+07:00. */
function writtenMoment(at: Date): string {
  const shifted = new Date(at.getTime() + CAMPUS_OFFSET_MS).toISOString();
  return `${shifted.slice(0, "2027-01-11T09:00:00".length)}${CAMPUS_OFFSET}`;
}

function startOf(day: string): Date {
  return new Date(`${day}T00:00:00${CAMPUS_OFFSET}`);
}

async function readLeaves(
  db: Database,
  dormDay: DormDay,
  from: string,
  to: string,
): Promise<BamLeave[]> {
  const firstMoment = startOf(from);
  const rows = await db
    .select({
      id: dormLeaves.id,
      nim: students.nim,
      kind: dormLeaves.kind,
      startsAt: dormLeaves.startsAt,
      endsAt: dormLeaves.endsAt,
      returnedAt: dormLeaves.returnedAt,
    })
    .from(dormLeaves)
    .innerJoin(students, eq(students.id, dormLeaves.studentId))
    .where(
      and(
        inArray(dormLeaves.status, APPROVED_STATUSES),
        gte(
          dormLeaves.startsAt,
          startOf(daysAfter(from, -LONGEST_SINCE_START)),
        ),
        lt(dormLeaves.startsAt, startOf(daysAfter(to, 1))),
        or(
          gte(dormLeaves.endsAt, firstMoment),
          gte(dormLeaves.returnedAt, firstMoment),
        ),
        livesInAny(DORM_IDS, dormDay),
      ),
    )
    .orderBy(asc(dormLeaves.startsAt), asc(dormLeaves.id));
  return rows.map((row) => ({
    id: row.id,
    nim: row.nim,
    jenis: KIND_NAMES[row.kind],
    mulai: writtenMoment(row.startsAt),
    selesai: writtenMoment(row.endsAt),
    // The database keeps a return time exactly for leave that is Selesai.
    status: row.returnedAt === null ? "disetujui" : "selesai",
    kembali: row.returnedAt && writtenMoment(row.returnedAt),
  }));
}

async function readHealth(
  db: Database,
  dormDay: DormDay,
  from: string,
): Promise<BamHealth[]> {
  const rows = await db
    .select({
      nim: students.nim,
      status: dormHealthStatuses.status,
      changedAt: dormHealthStatuses.changedAt,
    })
    .from(dormHealthStatuses)
    .innerJoin(students, eq(students.id, dormHealthStatuses.studentId))
    .where(
      and(
        isNull(dormHealthStatuses.removedAt),
        or(
          ne(dormHealthStatuses.status, "recovered"),
          gte(dormHealthStatuses.changedAt, startOf(from)),
        ),
        livesInAny(DORM_IDS, dormDay),
      ),
    )
    .orderBy(asc(students.nim));
  return rows.map((row) => ({
    nim: row.nim,
    status: HEALTH_NAMES[row.status],
    sejak: writtenMoment(row.changedAt),
  }));
}

/**
 * The approved leave and the health status of the residents of a dorm, as
 * they are at a moment, from 7 days before that day to 7 days after it.
 * It is always the whole state, so what is not in it no longer holds. A
 * thing the reader may not read is left empty.
 */
export async function readBamState(
  db: Database,
  reads: readonly OutsideRead[],
  now: Date,
): Promise<BamState> {
  const today = campusDay(now);
  const from = daysAfter(today, -DAYS_AROUND);
  const to = daysAfter(today, DAYS_AROUND);
  const dormDay = await readDormDay(db, today);
  const mayReadLeave = mayRead(reads, "read_approved_dorm_leave");
  const mayReadHealth = mayRead(reads, "read_dorm_health_status");
  return {
    versi: 1,
    rentang: { dari: from, sampai: to },
    izin: mayReadLeave ? await readLeaves(db, dormDay, from, to) : [],
    sakit: mayReadHealth ? await readHealth(db, dormDay, from) : [],
  };
}
