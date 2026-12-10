import { and, asc, eq, isNull } from "drizzle-orm";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import {
  accounts,
  mentorGroupMentors,
  mentorGroups,
  studyPrograms,
} from "@/db/schema";
import type { ShownGroup } from "@/ui/group-code";
import { groupsVisibleTo } from "./visible-groups";

/** A group the form offers, with the name of its mentor of today. */
export interface EvaluationChoice extends ShownGroup {
  id: string;
  /** Null for a group that has no mentor today. */
  mentorName: string | null;
}

export interface StageChoices {
  stage: number;
  groups: EvaluationChoice[];
}

const HELD_TODAY = and(
  eq(mentorGroupMentors.groupId, mentorGroups.id),
  isNull(mentorGroupMentors.endsOn),
);

/**
 * The groups an account with this limit may choose from, the newest
 * angkatan first, then by program studi and number as the list of groups
 * has them.
 */
export function listEvaluationChoices(
  db: Database,
  limit: RowLimit,
): Promise<EvaluationChoice[]> {
  return db
    .select({
      id: mentorGroups.id,
      stage: mentorGroups.stage,
      entryPath: mentorGroups.entryPath,
      number: mentorGroups.number,
      name: mentorGroups.name,
      programCode: studyPrograms.code,
      mentorName: accounts.name,
    })
    .from(mentorGroups)
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .leftJoin(mentorGroupMentors, HELD_TODAY)
    .leftJoin(accounts, eq(accounts.id, mentorGroupMentors.mentorId))
    .where(groupsVisibleTo(limit))
    .orderBy(
      asc(mentorGroups.stage),
      asc(studyPrograms.name),
      asc(mentorGroups.entryPath),
      asc(mentorGroups.number),
    );
}

/** The choices under their Tahapan, in the order they came. */
export function choicesByStage(choices: EvaluationChoice[]): StageChoices[] {
  const stages: StageChoices[] = [];
  for (const choice of choices) {
    const last = stages.at(-1);
    if (last && last.stage === choice.stage) {
      last.groups.push(choice);
      continue;
    }
    stages.push({ stage: choice.stage, groups: [choice] });
  }
  return stages;
}
