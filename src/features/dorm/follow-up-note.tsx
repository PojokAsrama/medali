import { toneBadge } from "@/ui/tone-badge";
import { followUpWords } from "./follow-up-words";
import type { AnnouncedViolation } from "./violation-announcement";
import styles from "./violations.module.css";

/** What the note of a follow-up is drawn from. */
export type FollowUpOf = Pick<AnnouncedViolation, "punishment" | "followUp">;

/**
 * Under the Hukuman of a violation: that its Binsik or TKS was not
 * carried out and the day it was held, or that it was carried out since.
 * Nothing for a violation BAM marked never.
 */
export function FollowUpNote({ row }: { row: FollowUpOf }) {
  const { followUp } = row;
  if (followUp === null) return null;
  const tone = followUp.closedAt === null ? "warning" : "good";
  return (
    <div className={styles.followUp}>
      <span className={toneBadge(tone)}>
        {followUpWords(row.punishment, followUp)}
      </span>
    </div>
  );
}
