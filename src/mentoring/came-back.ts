import { and, eq, exists, gt, notExists, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "@/db/connect";
import {
  mentorGroupMemberChanges,
  mentorGroupMembers,
  mentorGroupPastMembers,
  mentorGroups,
} from "@/db/schema";
import { isCancelledNew } from "./old-group";

/**
 * A member who came back to their group when a regrouping was cancelled:
 * they were in a new group of it until it ended, and nobody moved them
 * since. What the new mentor filled in for them is shown with the group.
 * The cancel itself logs no move, so a logged move out of the new group is
 * that of a student who left it earlier, also when it ended empty.
 */
export function cameBack(db: Database): SQL {
  const formed = alias(mentorGroups, "cancelled_new_group");
  const movedAway = db
    .select({ one: sql`1` })
    .from(mentorGroupMemberChanges)
    .where(
      and(
        eq(mentorGroupMemberChanges.studentId, mentorGroupMembers.studentId),
        or(
          gt(mentorGroupMemberChanges.changedAt, formed.endedAt),
          eq(mentorGroupMemberChanges.groupBefore, formed.id),
        ),
      ),
    );
  return exists(
    db
      .select({ one: sql`1` })
      .from(mentorGroupPastMembers)
      .innerJoin(formed, eq(formed.id, mentorGroupPastMembers.groupId))
      .where(
        and(
          eq(mentorGroupPastMembers.studentId, mentorGroupMembers.studentId),
          isCancelledNew(formed),
          notExists(movedAway),
        ),
      ),
  );
}
