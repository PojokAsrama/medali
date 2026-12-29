import { shownMoment } from "@/ui/day";
import type { LeaveKind, LeaveStatus, ReportStatus } from "./leave-ids";
import { REPORT_OPENS_MINUTES } from "./leave-ids";
import {
  ALREADY_BACK,
  ITMK_NOT_RECORDED,
  LEAVE_NOT_APPROVED,
  LEAVE_NOT_STARTED,
  NEEDS_NO_REPORT,
  RECORD_NOT_APPROVED,
  REPORT_STILL_WAITS,
  RETURN_BEFORE_START,
  RETURN_IN_FUTURE,
  RETURN_RECORDED_FIRST,
  reportNotOpen,
} from "./return-messages";

/*
 * When a resident reports back from leave, and how late. Read by the
 * screen parts in the browser, so nothing here may take from the
 * database code.
 */

const MINUTE_MS = 60 * 1000;

/** What a leave holds that decides its return. */
export interface ReturningLeave {
  kind: LeaveKind;
  status: LeaveStatus;
  startsAt: Date;
  endsAt: Date;
}

/** Izin pesiar and Izin khusus are reported back from; ITMK is not. */
export function needsReturn(kind: LeaveKind): boolean {
  return kind !== "skip_activities";
}

/**
 * When "Lapor kembali ke asrama" opens: some minutes before the return
 * time, but never before the leave starts, as a return is never earlier
 * than the start.
 */
export function reportOpensAt(
  leave: Pick<ReturningLeave, "startsAt" | "endsAt">,
): Date {
  const opens = new Date(
    leave.endsAt.getTime() - REPORT_OPENS_MINUTES * MINUTE_MS,
  );
  return opens > leave.startsAt ? opens : leave.startsAt;
}

/**
 * How many minutes after the return time a return is, counting a part
 * of a minute as a whole one; 0 for a return on time.
 */
export function lateMinutes(returnedAt: Date, endsAt: Date): number {
  const late = returnedAt.getTime() - endsAt.getTime();
  if (late <= 0) return 0;
  return Math.ceil(late / MINUTE_MS);
}

/** Whether a return was late, and "Tepat waktu" or "Terlambat 12 menit". */
export interface Timeliness {
  late: boolean;
  words: string;
}

export function timelinessOf(returnedAt: Date, endsAt: Date): Timeliness {
  const minutes = lateMinutes(returnedAt, endsAt);
  if (minutes === 0) return { late: false, words: "Tepat waktu" };
  return { late: true, words: `Terlambat ${minutes} menit` };
}

/**
 * Why a report of a return from a leave is refused at a moment, or null
 * when it may be sent: ITMK needs none, leave that is Selesai has its
 * return already, other leave than approved has none, and the report
 * opens some minutes before the return time. Leave that was reported back
 * from before keeps its report open, as an extension may have moved the
 * return time since.
 */
export function reportFault(
  leave: ReturningLeave,
  at: Date,
  wasReported = false,
) {
  if (!needsReturn(leave.kind)) return NEEDS_NO_REPORT;
  if (leave.status === "completed") return ALREADY_BACK;
  if (leave.status !== "approved") return LEAVE_NOT_APPROVED;
  const opens = reportOpensAt(leave);
  if (!wasReported && at < opens) return reportNotOpen(shownMoment(opens));
  return null;
}

/**
 * Whether a resident is out of the dorm on a leave at a moment: approved
 * Izin pesiar or Izin khusus that has started, with no return and no
 * report that waits.
 */
export function isOut(
  leave: ReturningLeave,
  hasOpenReport: boolean,
  now: Date,
): boolean {
  if (!needsReturn(leave.kind)) return false;
  if (leave.status !== "approved") return false;
  if (leave.startsAt > now) return false;
  return !hasOpenReport;
}

/**
 * Whether a leave is late at a moment: back after its return time,
 * reported after it, or out past it. ITMK is never late.
 */
export function isLateReturn(
  leave: ReturningLeave & { returnedAt: Date | null },
  openReport: Pick<LatestReport, "sentAt"> | null,
  now: Date,
): boolean {
  if (!needsReturn(leave.kind)) return false;
  if (leave.returnedAt !== null) return leave.returnedAt > leave.endsAt;
  if (leave.status !== "approved") return false;
  if (openReport !== null) return openReport.sentAt > leave.endsAt;
  return leave.startsAt <= now && leave.endsAt < now;
}

/**
 * Why "Catat sudah kembali" is refused for a leave at a moment, or null
 * when the return may be recorded: the resident must be out, and the
 * time of the return must lie between the start and now.
 */
export function recordFault(
  leave: ReturningLeave,
  hasOpenReport: boolean,
  returnedAt: Date,
  now: Date,
) {
  if (!needsReturn(leave.kind)) return ITMK_NOT_RECORDED;
  if (leave.status === "completed") return RETURN_RECORDED_FIRST;
  if (leave.status !== "approved") return RECORD_NOT_APPROVED;
  if (leave.startsAt > now) return LEAVE_NOT_STARTED;
  if (hasOpenReport) return REPORT_STILL_WAITS;
  if (returnedAt > now) return RETURN_IN_FUTURE;
  if (returnedAt < leave.startsAt) return RETURN_BEFORE_START;
  return null;
}

/** The latest report of a leave as the resident's history reads it. */
export interface LatestReport {
  status: ReportStatus;
  sentAt: Date;
  /** The note of whoever rejected it; empty for any other. */
  rejectionNote: string;
}

/** Whether a report still waits for BAM - BPHK or Pengelola Asrama. */
export function isOpenReport(
  report: Pick<LatestReport, "status"> | null,
): boolean {
  if (report === null) return false;
  return report.status === "waiting" || report.status === "verified";
}

/** What "Riwayat izin saya" offers and says about the return from a leave. */
export type OwnReturn =
  | { kind: "none" }
  /** Lapor kembali dibuka (time). */
  | { kind: "opens"; at: string }
  /** "Lapor kembali ke asrama", after the note of a rejected report when there is one. */
  | { kind: "open"; rejectionNote: string | null }
  /** Lapor keluar dulu sebelum lapor kembali: the report has opened, but not been reported out. */
  | { kind: "needsDeparture" }
  /** A report that waits, with when it was sent and how late. */
  | {
      kind: "sent";
      status: ReportStatus;
      sentAt: string;
      timeliness: Timeliness;
    }
  /** Back: the actual return and how late. */
  | { kind: "back"; returnedAt: string; timeliness: Timeliness };

/**
 * What the resident's history shows about the return from a leave at a
 * moment, from its latest report, whether it was reported out, and its
 * actual return. Nothing for ITMK and for leave that is not approved.
 * "Lapor kembali ke asrama" waits for the report of leaving.
 */
export function ownReturnOf(
  leave: ReturningLeave & { returnedAt: Date | null },
  report: LatestReport | null,
  hasDeparture: boolean,
  now: Date,
): OwnReturn {
  if (!needsReturn(leave.kind)) return { kind: "none" };
  if (leave.status === "completed" && leave.returnedAt !== null) {
    return {
      kind: "back",
      returnedAt: shownMoment(leave.returnedAt),
      timeliness: timelinessOf(leave.returnedAt, leave.endsAt),
    };
  }
  if (leave.status !== "approved") return { kind: "none" };
  if (report !== null && isOpenReport(report)) {
    return {
      kind: "sent",
      status: report.status,
      sentAt: shownMoment(report.sentAt),
      timeliness: timelinessOf(report.sentAt, leave.endsAt),
    };
  }
  const opens = reportOpensAt(leave);
  if (report === null && now < opens)
    return { kind: "opens", at: shownMoment(opens) };
  if (!hasDeparture) {
    // Past the return time the report of leaving is closed, and says so itself.
    if (now > leave.endsAt) return { kind: "none" };
    return { kind: "needsDeparture" };
  }
  const rejectionNote = report === null ? null : report.rejectionNote;
  return { kind: "open", rejectionNote };
}
