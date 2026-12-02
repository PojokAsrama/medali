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

/** Whether a reviewer checks requests of this kind. */
export function reviewsKind(
  reviewer: LeaveReviewer,
  _leave: ReviewedKind,
): boolean {
  return reviewer === "compliance";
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
