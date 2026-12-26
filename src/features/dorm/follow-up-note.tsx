import { toneBadge } from "@/ui/tone-badge";
import { CloseFollowUpButton } from "./close-follow-up-button";
import { closeQuestion, followUpWords } from "./follow-up-words";
import { isOwnRecord } from "./own-record";
import type { AnnouncedViolation } from "./violation-announcement";
import styles from "./violations.module.css";

/** What the note of a follow-up is drawn from. */
type FollowUpOf = Pick<
  AnnouncedViolation,
  "id" | "studentId" | "name" | "punishment" | "followUp"
>;

/** An account that may close follow-ups, but none of its own student. */
export interface FollowUpCloser {
  ownStudentId: string | null;
}

/**
 * Under the Hukuman of a violation: that its Binsik or TKS was not
 * carried out and the day it was held, with "Sudah dilaksanakan" for a
 * `closer`, or that it was carried out since. Nothing for a violation
 * without a mark.
 */
export function FollowUpNote({
  row,
  closer,
}: {
  row: FollowUpOf;
  /** The account, or null for one that closes none. */
  closer: FollowUpCloser | null;
}) {
  const { followUp } = row;
  if (followUp === null) return null;
  const isOpen = followUp.closedAt === null;
  const mayClose =
    closer !== null && !isOwnRecord(closer.ownStudentId, row.studentId);
  return (
    <div className={styles.followUp}>
      <span className={toneBadge(isOpen ? "warning" : "good")}>
        {followUpWords(row.punishment, followUp)}
      </span>
      {isOpen && mayClose && (
        <CloseFollowUpButton
          violationId={row.id}
          question={closeQuestion(row.punishment, row.name)}
        />
      )}
    </div>
  );
}
