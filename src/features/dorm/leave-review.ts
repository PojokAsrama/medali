import type { LeaveKind, LeaveReviewer, SpecialReason } from "./leave-ids";

/*
 * Who checks which leave request before Pengelola Asrama does. Read by
 * the screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** What of a request decides who may review it. */
export interface ReviewedKind {
  kind: LeaveKind;
  specialReason: SpecialReason | null;
}

/**
 * Whether a reviewer checks requests of this kind: BAM - KI every
 * request, BAM - Kesehatan only Izin khusus for "Sakit atau berobat".
 */
export function reviewsKind(
  reviewer: LeaveReviewer,
  leave: ReviewedKind,
): boolean {
  if (reviewer === "compliance") return true;
  return leave.kind === "special" && leave.specialReason === "sick";
}

/**
 * The reviewer an account acts as on a request: the first of its
 * reviewers that checks requests of its kind, or null for none.
 */
export function reviewerFor(
  reviewers: readonly LeaveReviewer[],
  leave: ReviewedKind,
): LeaveReviewer | null {
  return reviewers.find((reviewer) => reviewsKind(reviewer, leave)) ?? null;
}
