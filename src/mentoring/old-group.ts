import { type SQL, sql } from "drizzle-orm";
import {
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroups,
} from "@/db/schema";
import { NOT_ENDED } from "./group-in-force";

/**
 * A "Kelompok lama": a group whose members a regrouping in force moved to
 * new groups. It is ended for every read of groups in force, and its
 * mentor of then goes on with its attendance lists.
 */
export const IS_OLD_GROUP: SQL = sql`exists (
  select 1 from ${cohortAssignmentOldGroups}
  inner join ${cohortAssignments}
    on ${cohortAssignments.id} = ${cohortAssignmentOldGroups.assignmentId}
  where ${cohortAssignmentOldGroups.groupId} = ${mentorGroups.id}
    and ${cohortAssignments.status} = 'fixed'
)`;

/**
 * A group whose number no other group may be given: one in force, and a
 * "Kelompok lama", which is in force again when its regrouping is
 * cancelled.
 */
export const KEEPS_NUMBER: SQL = sql`(${NOT_ENDED} or ${IS_OLD_GROUP})`;
