import { and, eq, or, type SQL } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Action } from "@/auth/roles";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormLeaveRecommendations, dormLeaves, students } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { lettersIn } from "@/ui/letters-in";
import { NOTE_TOO_LONG } from "./decide-leave";
import {
  DECISION_NOTE_MAX_LENGTH,
  LEAVE_REVIEWERS,
  type LeaveReviewer,
} from "./leave-ids";
import {
  ALREADY_RECOMMENDED,
  type Decided,
  LEAVE_NOT_FOUND,
  REJECTION_NEEDS_NOTE,
  REVIEW_NOT_ALLOWED,
  tooLateToDecide,
} from "./leave-messages";
import { reachThrough } from "./leave-reach";
import { reviewerFor } from "./leave-review";
import { isOwnRecord, OWN_RECORD } from "./own-record";
import { removeLeaveAttachments } from "./remove-leave-pictures";

/** What a review made of a request. */
export type LeaveReview = "rejected" | "recommended";

export const NO_REVIEW = {
  ok: false,
  error: "Pilih Tolak atau Rekomendasikan.",
} as const;

/** The right each reviewer reviews through. */
const REVIEW_RIGHTS: Record<LeaveReviewer, Action> = {
  compliance: "review_dorm_leave",
  health: "review_sick_dorm_leave",
};

/** The reviewers the roles of an account act as. */
export function reviewersOf(roles: readonly RoleId[]): LeaveReviewer[] {
  return LEAVE_REVIEWERS.filter((reviewer) =>
    may(roles, REVIEW_RIGHTS[reviewer]),
  );
}

function checked(
  review: string,
  note: string,
): Parsed<{ review: LeaveReview; note: string }> {
  if (review !== "reject" && review !== "recommend") return NO_REVIEW;
  const trimmed = note.trim();
  if (lettersIn(trimmed) > DECISION_NOTE_MAX_LENGTH) return NOTE_TOO_LONG;
  if (review === "reject" && trimmed === "") return REJECTION_NEEDS_NOTE;
  const made = review === "reject" ? "rejected" : "recommended";
  return { ok: true, value: { review: made, note: trimmed } };
}

/** The requests of the students an account may review through any of its reviewers. */
function reviewReach(
  actor: AccountForAccess,
  reviewers: readonly LeaveReviewer[],
): SQL | undefined {
  const reaches = reviewers.map((reviewer) =>
    reachThrough(actor, REVIEW_RIGHTS[reviewer]),
  );
  return or(...reaches);
}

/**
 * The request, held until the review is kept, so a decision of
 * Pengelola Asrama at the same moment waits for it. Undefined when it is
 * not there or out of the account's reach.
 */
async function lockedLeave(db: Database, reach: SQL | undefined, id: string) {
  const [leave] = await db
    .select({
      studentId: dormLeaves.studentId,
      status: dormLeaves.status,
      kind: dormLeaves.kind,
      specialReason: dormLeaves.specialReason,
    })
    .from(dormLeaves)
    .innerJoin(students, eq(students.id, dormLeaves.studentId))
    .where(and(eq(dormLeaves.id, id), reach))
    .for("update", { of: dormLeaves });
  return leave;
}

async function hasRecommended(
  db: Database,
  id: string,
  reviewer: LeaveReviewer,
): Promise<boolean> {
  const [found] = await db
    .select({ leaveId: dormLeaveRecommendations.leaveId })
    .from(dormLeaveRecommendations)
    .where(
      and(
        eq(dormLeaveRecommendations.leaveId, id),
        eq(dormLeaveRecommendations.reviewer, reviewer),
      ),
    );
  return found !== undefined;
}

/**
 * "Tolak" and "Rekomendasikan" of BAM - KI on a request that waits, and
 * of BAM - Kesehatan on Izin khusus for "Sakit atau berobat", any other
 * request being answered to it as one that is not there. A
 * rejection makes it Ditolak with who, when and the note, which it
 * needs, as one of Pengelola Asrama does. A recommendation keeps who,
 * when and the note, and the request stays Diajukan. Refused for a role
 * that may not review, on the reviewer's own request, on a request that
 * no longer waits, and once the reviewer's role recommended it. The
 * request is held while it is checked and changed, so a review and a
 * decision at the same moment never both win: the second waits for the
 * first, then is refused. A rejected request loses its picture at once.
 */
export async function reviewLeave(
  db: Database,
  store: FileStore | null,
  actor: AccountForAccess,
  id: string,
  review: string,
  note: string,
): Promise<Decided<LeaveReview>> {
  const reviewers = reviewersOf(actor.roles);
  if (reviewers.length === 0) return REVIEW_NOT_ALLOWED;
  if (!isUuid(id)) return LEAVE_NOT_FOUND;
  const sent = checked(review, note);
  if (!sent.ok) return sent;
  const reach = reviewReach(actor, reviewers);
  const reviewed = await db.transaction(
    async (tx): Promise<Decided<LeaveReview>> => {
      const leave = await lockedLeave(tx, reach, id);
      if (!leave) return LEAVE_NOT_FOUND;
      const reviewer = reviewerFor(reviewers, leave);
      if (reviewer === null) return LEAVE_NOT_FOUND;
      if (isOwnRecord(actor.studentId, leave.studentId)) return OWN_RECORD;
      if (leave.status !== "submitted") return tooLateToDecide(leave.status);
      if (await hasRecommended(tx, id, reviewer)) return ALREADY_RECOMMENDED;
      if (sent.value.review === "rejected") {
        await tx
          .update(dormLeaves)
          .set({
            status: "rejected",
            decidedBy: actor.id,
            decidedAt: WRITTEN_NOW,
            decisionNote: sent.value.note,
          })
          .where(eq(dormLeaves.id, id));
        return { ok: true, value: "rejected" };
      }
      await tx.insert(dormLeaveRecommendations).values({
        leaveId: id,
        reviewer,
        recommendedBy: actor.id,
        recommendedAt: WRITTEN_NOW,
        note: sent.value.note,
      });
      return { ok: true, value: "recommended" };
    },
  );
  if (reviewed.ok && reviewed.value === "rejected") {
    await removeLeaveAttachments(db, store, eq(dormLeaves.id, id));
  }
  return reviewed;
}
