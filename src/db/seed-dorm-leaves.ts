import { eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import type { RoleId } from "@/auth/role-ids";
import type { LeaveReviewer } from "@/features/dorm/leave-ids";
import {
  BAM_CLARIFICATION,
  returnRejectedReason,
} from "@/features/dorm/violation-ids";
import type { Database } from "./connect";
import type { SampleResident } from "./sample-dorm-counts";
import {
  SAMPLE_LEAVE_RESIDENTS,
  type SampleLeave,
  type SampleReport,
  sampleDormLeaves,
  sampleReturns,
} from "./sample-dorm-leaves";
import {
  accountRoles,
  dormDepartureReports,
  dormLeaveRecommendations,
  dormLeaves,
  dormReturnReports,
  dormViolationChanges,
  dormViolations,
} from "./schema";
import { sampleResidents } from "./seed-dorm-counts";
import { sampleAttachmentParts } from "./seed-leave-attachments";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** A sample time on campus, such as 2026-10-14T19:00, as a moment. */
function campusMoment(time: string): Date {
  return new Date(`${time}:00+07:00`);
}

/** The first sample account with a role. */
export async function sampleAccount(
  db: Database,
  role: RoleId,
): Promise<string> {
  const [found] = await db
    .select({ id: accountRoles.accountId })
    .from(accountRoles)
    .where(eq(accountRoles.role, role))
    .limit(1);
  if (!found) throw new Error(`There is no sample account of ${role}.`);
  return found.id;
}

/** Who decides and checks the sample leave. */
interface SampleStaff {
  /** Pengelola Asrama, who decides the requests and validates reports. */
  managerId: string;
  /** BAM - BPHK, who verifies reports and records returns directly. */
  bamId: string;
  /** BAM - KI, who checks a report too. */
  complianceId: string;
  /** BAM - KI and BAM - Kesehatan, who recommend requests that wait. */
  reviewerIds: Record<LeaveReviewer, string>;
}

/**
 * When a sample request was sent: a day before it starts, or an hour ago
 * for one that starts sooner than that.
 */
function sentAtOf(leave: SampleLeave, now: Date): Date {
  const dayBefore = campusMoment(leave.startsAt).getTime() - DAY_MS;
  return new Date(Math.min(dayBefore, now.getTime() - HOUR_MS));
}

function isDecided(status: SampleLeave["status"]): boolean {
  return (
    status === "approved" || status === "rejected" || status === "completed"
  );
}

function rowOf(
  leave: SampleLeave,
  studentId: string,
  staff: SampleStaff,
  now: Date,
): typeof dormLeaves.$inferInsert {
  const {
    resident: _resident,
    startsAt,
    endsAt,
    returnedAt,
    recordedDirectly,
    report: _report,
    departedAt: _departedAt,
    recommendedBy: _recommendedBy,
    ...parts
  } = leave;
  const sentAt = sentAtOf(leave, now);
  const anHourLater = new Date(sentAt.getTime() + HOUR_MS);
  const decided = isDecided(leave.status);
  return {
    ...parts,
    id: crypto.randomUUID(),
    studentId,
    startsAt: campusMoment(startsAt),
    endsAt: campusMoment(endsAt),
    sentAt,
    decidedBy: decided ? staff.managerId : null,
    decidedAt: decided ? anHourLater : null,
    cancelledAt: leave.status === "cancelled" ? anHourLater : null,
    returnedAt: returnedAt === null ? null : campusMoment(returnedAt),
    returnRecordedBy: recordedDirectly ? staff.bamId : null,
  };
}

/** Ten minutes after a moment, but never after now. */
function soonAfter(moment: Date, now: Date): Date {
  return new Date(Math.min(moment.getTime() + 10 * MINUTE_MS, now.getTime()));
}

function checkerOf(report: SampleReport, staff: SampleStaff): string {
  return report.checkedBy === "compliance" ? staff.complianceId : staff.bamId;
}

/**
 * The violation of the resident of a report BAM - KI rejected: Klarifikasi
 * ke BAM, announced at the moment of the rejection, on the day of the
 * report, with its line in the log.
 */
function clarificationOf(
  report: typeof dormReturnReports.$inferInsert,
  resident: SampleResident,
): Clarification {
  const by = report.verifiedBy ?? "";
  const at = report.verifiedAt ?? report.sentAt;
  const id = crypto.randomUUID();
  return {
    violation: {
      id,
      batchId: crypto.randomUUID(),
      studentId: resident.id,
      dorm: resident.dorm,
      day: campusDay(report.sentAt),
      reason: returnRejectedReason(report.verifyNote ?? ""),
      punishment: BAM_CLARIFICATION,
      announcedAt: at,
      enteredBy: by,
      enteredAt: at,
    },
    line: { violationId: id, changedBy: by, changedAt: at, action: "entered" },
  };
}

interface Clarification {
  violation: typeof dormViolations.$inferInsert;
  line: typeof dormViolationChanges.$inferInsert;
}

function reportRowOf(
  report: SampleReport,
  leaveId: string,
  staff: SampleStaff,
  now: Date,
): typeof dormReturnReports.$inferInsert {
  const sentAt = campusMoment(report.sentAt);
  const checkedAt = soonAfter(sentAt, now);
  const isChecked = report.status !== "waiting";
  const isValidated = report.status === "validated";
  return {
    id: crypto.randomUUID(),
    leaveId,
    sentAt,
    status: report.status,
    verifiedBy: isChecked ? checkerOf(report, staff) : null,
    verifiedAt: isChecked ? checkedAt : null,
    verifyNote: report.verifyNote,
    validatedBy: isValidated ? staff.managerId : null,
    validatedAt: isValidated ? soonAfter(checkedAt, now) : null,
    validateNote: report.validateNote,
  };
}

const RECOMMENDATION_NOTES: Record<LeaveReviewer, string> = {
  compliance: "Data dan lampiran lengkap.",
  health: "Surat keterangan dokter sesuai keperluan.",
};

/**
 * The recommendations of a sample request, half an hour apart after it
 * was sent, in their order, but never after now.
 */
function recommendationRowsOf(
  leave: SampleLeave,
  row: { id: string; sentAt: Date },
  staff: SampleStaff,
  now: Date,
): (typeof dormLeaveRecommendations.$inferInsert)[] {
  const reviewers = leave.recommendedBy ?? [];
  return reviewers.map((reviewer, place) => {
    const later = row.sentAt.getTime() + (place + 1) * 30 * MINUTE_MS;
    return {
      leaveId: row.id,
      reviewer,
      recommendedBy: staff.reviewerIds[reviewer],
      recommendedAt: new Date(Math.min(later, now.getTime())),
      note: RECOMMENDATION_NOTES[reviewer],
    };
  });
}

/** A sample request, and whether it names the sample picture. */
interface SampleRequest {
  leave: SampleLeave;
  hasPicture: boolean;
}

/**
 * The sample requests around today name the sample picture. Those of
 * residents out or reported back name none, as a request sent before a
 * picture was asked for.
 */
function sampleRequests(day: string, now: Date): SampleRequest[] {
  return [
    ...sampleDormLeaves(day).map((leave) => ({ leave, hasPicture: true })),
    ...sampleReturns(now).map((leave) => ({ leave, hasPicture: false })),
  ];
}

/**
 * Adds the sample leave requests around today, of the first residents
 * by name of the running sample period, decided by the sample Pengelola
 * Asrama, with the sample reports of leaving the dorm and of a return,
 * which the sample BAM - BPHK verifies, but for one the sample BAM - KI
 * rejects, with the violation that adds, and the recommendations of the
 * sample BAM - KI and BAM - Kesehatan. Their photos and pictures are added by the sample
 * photos command, as those of the sample attendance are. `day` is today
 * on campus.
 */
export async function addSampleDormLeaves(
  db: Database,
  day: string,
  now: Date = new Date(),
): Promise<void> {
  const residents = await sampleResidents(db);
  if (residents.length < SAMPLE_LEAVE_RESIDENTS) {
    throw new Error("There are too few sample residents for the leave.");
  }
  const staff = {
    managerId: await sampleAccount(db, "dorm_manager"),
    bamId: await sampleAccount(db, "bam_bphk"),
    complianceId: await sampleAccount(db, "bam_compliance"),
    reviewerIds: {
      compliance: await sampleAccount(db, "bam_compliance"),
      health: await sampleAccount(db, "bam_health"),
    },
  };
  const recommendations: (typeof dormLeaveRecommendations.$inferInsert)[] = [];
  const reports: (typeof dormReturnReports.$inferInsert)[] = [];
  const departures: (typeof dormDepartureReports.$inferInsert)[] = [];
  const clarifications: Clarification[] = [];
  const rows = sampleRequests(day, now).map(({ leave, hasPicture }) => {
    const resident = residents[leave.resident];
    if (!resident) throw new Error("A sample resident is missing.");
    const row = {
      ...rowOf(leave, resident.id, staff, now),
      ...(hasPicture ? sampleAttachmentParts() : {}),
    };
    if (leave.report) {
      const report = reportRowOf(leave.report, row.id, staff, now);
      reports.push(report);
      if (isRejectedByCompliance(leave.report)) {
        clarifications.push(clarificationOf(report, resident));
      }
    }
    recommendations.push(...recommendationRowsOf(leave, row, staff, now));
    if (leave.departedAt !== null) {
      departures.push({
        id: crypto.randomUUID(),
        leaveId: row.id,
        sentAt: campusMoment(leave.departedAt),
      });
    }
    return row;
  });
  await db.insert(dormLeaves).values(rows);
  await db.insert(dormReturnReports).values(reports);
  await db.insert(dormDepartureReports).values(departures);
  await db.insert(dormLeaveRecommendations).values(recommendations);
  await addClarifications(db, clarifications);
}

function isRejectedByCompliance(report: SampleReport): boolean {
  return report.checkedBy === "compliance" && report.status === "rejected";
}

async function addClarifications(
  db: Database,
  clarifications: Clarification[],
): Promise<void> {
  if (clarifications.length === 0) return;
  await db
    .insert(dormViolations)
    .values(clarifications.map((each) => each.violation));
  await db
    .insert(dormViolationChanges)
    .values(clarifications.map((each) => each.line));
}
