import { type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import {
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroups,
} from "@/db/schema";
import { NOT_ENDED } from "./group-in-force";

/** The columns of a group the rules below read, also under another name. */
type GroupColumns = Record<"id" | "formedIn" | "endedAt", AnyPgColumn>;

function isOldGroup(group: GroupColumns): SQL {
  return sql`exists (
  select 1 from ${cohortAssignmentOldGroups}
  inner join ${cohortAssignments}
    on ${cohortAssignments.id} = ${cohortAssignmentOldGroups.assignmentId}
  where ${cohortAssignmentOldGroups.groupId} = ${group.id}
    and ${cohortAssignments.status} = 'fixed'
)`;
}

/**
 * A "Kelompok lama": a group whose members a regrouping in force moved to
 * new groups. It is ended for every read of groups in force, and its
 * mentor of then goes on with its attendance lists.
 */
export const IS_OLD_GROUP: SQL = isOldGroup(mentorGroups);

/** A group a regrouping formed that is over: the regrouping was cancelled. */
export function isCancelledNew(group: GroupColumns): SQL {
  return sql`(${group.formedIn} is not null and ${group.endedAt} is not null and not ${isOldGroup(group)})`;
}

/**
 * A group whose number no other group may be given: one in force, and a
 * "Kelompok lama", which is in force again when its regrouping is
 * cancelled.
 */
export const KEEPS_NUMBER: SQL = sql`(${NOT_ENDED} or ${IS_OLD_GROUP})`;

/**
 * A group a regrouping formed, and a "Kelompok lama". Its students can
 * have meetings on the lists of another group. The ticks of a draft say
 * nothing here: they come and go, and marks must not count by them.
 */
export const IS_REGROUPED: SQL = sql`(${mentorGroups.formedIn} is not null or ${IS_OLD_GROUP})`;
