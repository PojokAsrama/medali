import { eq } from "drizzle-orm";
import type { AssignmentKey } from "@/features/cohort-assignments/assignment-key";
import { chooseMentor } from "@/features/cohort-assignments/choose-mentor";
import { chooseOldGroups } from "@/features/cohort-assignments/choose-old-groups";
import { fixAssignment } from "@/features/cohort-assignments/fix-assignment";
import {
  markOf,
  readClassSplit,
  saveClassGroups,
} from "@/features/cohort-assignments/save-class-groups";
import { readAssignment } from "@/features/cohort-assignments/stored-assignment";
import { EVERY_ROW } from "@/features/cohort-assignments/visible-assignments";
import type { Parsed } from "@/parsed";
import type { Database } from "./connect";
import type { SamplePeriod } from "./sample-data";
import { isGroupOf } from "./sample-mentor-groups";
import { SAMPLE_REGROUPING } from "./sample-regrouping";
import { accounts, mentorGroups } from "./schema";
import type { AddedGroup } from "./seed-mentor-groups";
import { periodIdOf } from "./seed-mentoring-meetings";

/** The value of a step, or a stop when the app itself refuses it. */
function taken<T>(answer: Parsed<T>): T {
  if (!answer.ok) throw new Error(`The sample perombakan: ${answer.error}`);
  return answer.value;
}

async function readNewMentorId(db: Database): Promise<string> {
  const [mentor] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(eq(accounts.name, SAMPLE_REGROUPING.newMentor));
  if (!mentor) throw new Error("The new mentor of the sample is missing.");
  return mentor.id;
}

async function readStage(db: Database, groupId: string): Promise<number> {
  const [group] = await db
    .select({ stage: mentorGroups.stage })
    .from(mentorGroups)
    .where(eq(mentorGroups.id, groupId));
  if (!group) throw new Error("The group of the sample perombakan is missing.");
  return group.stage;
}

async function readDraft(db: Database, key: AssignmentKey) {
  const draft = await readAssignment(db, EVERY_ROW, key);
  if (draft === null) throw new Error("The sample perombakan has no draft.");
  return draft;
}

/**
 * Adds the sample perombakan, fixed today, through the same steps the app
 * takes, as the work of the sample Kepala Unit. The groups with their
 * mentors and the lists of their first two meetings must be there.
 */
export async function addSampleRegrouping(
  db: Database,
  groups: AddedGroup[],
  period: SamplePeriod,
  by: string,
): Promise<void> {
  const old = groups.find(({ sample }) => isGroupOf(sample, SAMPLE_REGROUPING));
  if (!old) throw new Error("The group of the sample perombakan is missing.");
  const actor = { id: by, roles: ["head_of_unit" as const] };
  const stage = await readStage(db, old.id);
  const periodId = await periodIdOf(db, period);
  const key = { stage, periodId, round: 1 };
  const { lastMeeting, decreeNumber, reason } = SAMPLE_REGROUPING;

  const choices = [{ groupId: old.id, lastMeeting }];
  taken(await chooseOldGroups(db, actor, { ...key, version: 0, choices }));
  const split = taken(await readClassSplit(db, actor, key));
  const { version } = await readDraft(db, key);
  const chosen = { ...key, version };
  taken(await saveClassGroups(db, actor, chosen, markOf(split)));

  const mentorId = await readNewMentorId(db);
  const formed = await readDraft(db, key);
  for (const [place, { id: groupId }] of formed.groups.entries()) {
    const draft = { ...key, version: formed.version + place };
    taken(await chooseMentor(db, actor, { ...draft, groupId, mentorId }));
  }

  const { version: ready } = await readDraft(db, key);
  const decree = { decreeNumber, reason, effectiveOn: null };
  taken(await fixAssignment(db, actor, { ...key, ...decree, version: ready }));
}
