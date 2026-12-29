import {
  and,
  asc,
  count,
  eq,
  ilike,
  isNull,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import { containsPattern } from "@/db/contains-pattern";
import {
  accounts,
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMentors,
  mentorGroupPastMembers,
  mentorGroups,
  students,
  studyPrograms,
} from "@/db/schema";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import { MEMBERS } from "@/mentoring/member-count";
import type { ShownGroup } from "@/ui/group-code";
import { PAGE_SIZE, pageWithin } from "@/ui/list-pages";
import type { GroupListFilters } from "./group-list-address";
import { groupsVisibleTo, oldGroupsVisibleTo } from "./visible-groups";

/** One row of the Kelompok pengasuhan list. */
export interface ListedGroup extends ShownGroup {
  id: string;
  studyProgram: string;
  /** The mentor of today. Null for a group that has none. */
  mentorName: string | null;
  /** The day the mentor of today took the group. */
  mentorSince: string | null;
  /** How many Aktif students the group holds. */
  members: number;
  /** How many mentor lines the group has had, the one of today included. */
  mentorLines: number;
  /** The day a "Kelompok lama" was formed anew. Left out for any other. */
  regroupedOn?: string | null;
}

/** The mentor line of today, named apart from the lines that are counted. */
const mentorToday = alias(mentorGroupMentors, "mentor_today");

const MENTOR_LINES = sql`(
  select count(*) from ${mentorGroupMentors}
  where ${mentorGroupMentors.groupId} = ${mentorGroups.id}
)`.mapWith(Number);

const ROW = {
  id: mentorGroups.id,
  stage: mentorGroups.stage,
  entryPath: mentorGroups.entryPath,
  number: mentorGroups.number,
  name: mentorGroups.name,
  programCode: studyPrograms.code,
  studyProgram: studyPrograms.name,
  mentorName: accounts.name,
  mentorSince: mentorToday.startsOn,
  members: MEMBERS,
  mentorLines: MENTOR_LINES,
};

/** How many Aktif students a "Kelompok lama" held when it was formed anew. */
const MEMBERS_THEN = sql`(
  select count(*) from ${mentorGroupPastMembers}
  inner join ${students} on ${students.id} = ${mentorGroupPastMembers.studentId}
  where ${mentorGroupPastMembers.groupId} = ${mentorGroups.id}
    and ${mentorGroupPastMembers.regroupedIn} is not null
    and ${ACTIVE_MEMBER}
)`.mapWith(Number);

const REGROUPED_ON = sql<string | null>`(
  select ${cohortAssignments.effectiveOn} from ${cohortAssignments}
  inner join ${cohortAssignmentOldGroups}
    on ${cohortAssignmentOldGroups.assignmentId} = ${cohortAssignments.id}
  where ${cohortAssignmentOldGroups.groupId} = ${mentorGroups.id}
    and ${cohortAssignments.status} = 'fixed'
)`;

const OLD_ROW = { ...ROW, members: MEMBERS_THEN, regroupedOn: REGROUPED_ON };

/**
 * The name of a group as `groupName` shows it, for the database to search
 * in: its own name, or else its code as `groupCode` writes it. A check
 * keeps the two the same.
 */
const SHOWN_NAME = sql`coalesce(${mentorGroups.name}, (
  'KP T' || ${mentorGroups.stage}::text || '-'
  || ${studyPrograms.code}
  || case when ${mentorGroups.entryPath} = 'transfer' then '-AJ-' else '-' end
  || case when ${mentorGroups.number} < 10 then '0' else '' end
  || ${mentorGroups.number}::text
))`;

/** Groups whose name or mentor of today holds the text. */
function matchesSearch(query: string): SQL | undefined {
  if (query === "") return undefined;
  const pattern = containsPattern(query);
  return or(ilike(SHOWN_NAME, pattern), ilike(accounts.name, pattern));
}

function inProgram(id: number | null): SQL | undefined {
  return id === null ? undefined : eq(mentorGroups.studyProgramId, id);
}

function inStage(stage: number | null): SQL | undefined {
  return stage === null ? undefined : eq(mentorGroups.stage, stage);
}

/** The groups an account may see that match every filter. */
function found(limit: RowLimit, filters: GroupListFilters): SQL | undefined {
  return and(
    filters.isOld ? oldGroupsVisibleTo(limit) : groupsVisibleTo(limit),
    matchesSearch(filters.query),
    inProgram(filters.studyProgramId),
    inStage(filters.stage),
  );
}

const HELD_TODAY = and(
  eq(mentorToday.groupId, mentorGroups.id),
  isNull(mentorToday.endsOn),
);

/** The search reads the program studi and the mentor, so both are joined. */
async function countGroups(
  db: Database,
  condition: SQL | undefined,
): Promise<number> {
  const [counted] = await db
    .select({ matching: count() })
    .from(mentorGroups)
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .leftJoin(mentorToday, HELD_TODAY)
    .leftJoin(accounts, eq(accounts.id, mentorToday.mentorId))
    .where(condition);
  return counted?.matching ?? 0;
}

function readRows(
  db: Database,
  condition: SQL | undefined,
  page: number,
  isOld: boolean,
): Promise<ListedGroup[]> {
  return db
    .select(isOld ? OLD_ROW : ROW)
    .from(mentorGroups)
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .leftJoin(mentorToday, HELD_TODAY)
    .leftJoin(accounts, eq(accounts.id, mentorToday.mentorId))
    .where(condition)
    .orderBy(
      asc(mentorGroups.stage),
      asc(studyPrograms.name),
      asc(mentorGroups.entryPath),
      asc(mentorGroups.number),
    )
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
}

export interface GroupPage {
  groups: ListedGroup[];
  /** How many groups match in all, on every page. */
  matching: number;
  /** The page given: the one asked for, or the last when it is past it. */
  page: number;
}

/**
 * One page of the groups an account may see that match the filters: the
 * first Tahapan first, then by program studi, jalur and number.
 */
export async function listGroups(
  db: Database,
  limit: RowLimit,
  filters: GroupListFilters,
  page: number,
): Promise<GroupPage> {
  const condition = found(limit, filters);
  const matching = await countGroups(db, condition);
  const given = pageWithin(page, matching);
  if (matching === 0) return { groups: [], matching, page: given };
  const groups = await readRows(db, condition, given, filters.isOld ?? false);
  return { groups, matching, page: given };
}
