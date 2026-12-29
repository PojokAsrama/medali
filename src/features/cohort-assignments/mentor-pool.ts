import { and, eq, isNull, or, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  accountRoles,
  accounts,
  mentorGroupMentors,
  mentorGroups,
  mentorReplacements,
} from "@/db/schema";
import { LEFT_AS_INACTIVE } from "@/mentoring/left-group";
import { isPromisedBy } from "@/mentoring/waiting-replacement";
import type { AssignmentKey } from "./assignment-key";
import { mentorsToChoose } from "./mentor-choices";
import type { PoolMentor } from "./mentor-options";
import { isRegroupedIn } from "./old-groups";

/** A mentor line of today, of a group that is in force. */
const HELD_TODAY = and(
  isNull(mentorGroupMentors.endsOn),
  isNull(mentorGroups.endedAt),
);

/** Whether an account has the Pengasuh role and is not removed. */
const HAS_MENTOR_ROLE = sql<boolean>`(
  ${accounts.deletedAt} is null
  and exists (
    select 1 from ${accountRoles}
    where ${accountRoles.accountId} = ${accounts.id}
      and ${accountRoles.role} = 'mentor'
  )
)`;

const HOLDS_A_GROUP = sql`exists (
  select 1 from ${mentorGroupMentors}
  inner join ${mentorGroups}
    on ${mentorGroups.id} = ${mentorGroupMentors.groupId}
  where ${and(eq(mentorGroupMentors.mentorId, accounts.id), HELD_TODAY)}
)`;

/** The Tahapan of every group held today, with who holds it. */
function readHeldStages(db: Database) {
  return db
    .select({
      mentorId: mentorGroupMentors.mentorId,
      stage: mentorGroups.stage,
    })
    .from(mentorGroupMentors)
    .innerJoin(mentorGroups, eq(mentorGroups.id, mentorGroupMentors.groupId))
    .where(HELD_TODAY);
}

/**
 * Whether a waiting replacement keeps a mentor for a group. One of a
 * group that the draft of a regrouping forms anew does not: fixing the
 * regrouping cancels it.
 */
function isPromisedElsewhere(key: AssignmentKey) {
  return isPromisedBy(
    sql`not ${isRegroupedIn(key, mentorReplacements.groupId)}`,
  );
}

/** The staff who have the Pengasuh role or hold a group today. */
function readMentors(db: Database, key: AssignmentKey) {
  return db
    .select({
      id: accounts.id,
      name: accounts.name,
      title: accounts.title,
      unit: accounts.unit,
      hasMentorRole: HAS_MENTOR_ROLE,
      leftAsInactive: LEFT_AS_INACTIVE,
      isPromised: isPromisedElsewhere(key),
    })
    .from(accounts)
    .where(and(isNull(accounts.studentId), or(HAS_MENTOR_ROLE, HOLDS_A_GROUP)));
}

/**
 * The mentors that may be chosen for a group of the draft a key names, by
 * name: see
 * `mayBeChosen`. Read at the server for the choices the tab offers
 * and again for every choice that is sent. The NIP of a mentor is never
 * read.
 */
export async function readMentorPool(
  db: Database,
  key: AssignmentKey,
): Promise<PoolMentor[]> {
  const [mentors, held] = await Promise.all([
    readMentors(db, key),
    readHeldStages(db),
  ]);
  const candidates = mentors.map((mentor) => ({
    ...mentor,
    heldStages: held
      .filter((line) => line.mentorId === mentor.id)
      .map((line) => line.stage),
  }));
  return mentorsToChoose(candidates);
}
