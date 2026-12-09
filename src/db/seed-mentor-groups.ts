import { and, inArray, isNull } from "drizzle-orm";
import type { Database } from "./connect";
import {
  type SampleMentorGroup,
  sampleMentorGroups,
} from "./sample-mentor-groups";
import type { SampleStudent } from "./sample-students";
import {
  accounts,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroups,
  students,
  studyPrograms,
} from "./schema";

type NewGroup = typeof mentorGroups.$inferInsert;

function idOf<Id>(ids: Map<string, Id>, key: string, what: string): Id {
  const id = ids.get(key);
  if (id === undefined) {
    throw new Error(`A sample mentor group names a ${what} that is missing.`);
  }
  return id;
}

async function programIdsByName(db: Database): Promise<Map<string, number>> {
  const programs = await db.select().from(studyPrograms);
  return new Map(programs.map((program) => [program.name, program.id]));
}

export async function studentIdsByNim(
  db: Database,
): Promise<Map<string, string>> {
  const found = await db
    .select({ id: students.id, nim: students.nim })
    .from(students);
  return new Map(found.map((student) => [student.nim, student.id]));
}

export async function mentorIdsByName(
  db: Database,
  groups: SampleMentorGroup[],
): Promise<Map<string, string>> {
  const names = groups.flatMap((group) =>
    group.mentors.map((mentor) => mentor.name),
  );
  const found = await db
    .select({ id: accounts.id, name: accounts.name })
    .from(accounts)
    .where(and(inArray(accounts.name, names), isNull(accounts.studentId)));
  return new Map(found.map((account) => [account.name, account.id]));
}

/** The Tahapan each student is in, by NIM. */
async function stagesByNim(db: Database): Promise<Map<string, number>> {
  const found = await db
    .select({ nim: students.nim, stage: students.stage })
    .from(students);
  return new Map(found.map((student) => [student.nim, student.stage]));
}

/** What tells one group in force from every other, as the database keeps it. */
function groupKey(group: NewGroup): string {
  return `${group.studyProgramId} ${group.stage} ${group.entryPath} ${group.number}`;
}

/**
 * A sample group holds students of one angkatan, who are all in one
 * Tahapan: the group is of that Tahapan. It is numbered from 1 within its
 * Tahapan, program studi and jalur, in the order of the sample groups.
 */
function newGroups(
  groups: SampleMentorGroup[],
  programIds: Map<string, number>,
  stages: Map<string, number>,
): NewGroup[] {
  const highest = new Map<string, number>();
  return groups.map((group) => {
    const studyProgramId = idOf(
      programIds,
      group.studyProgram,
      "study program",
    );
    const stage = idOf(stages, group.memberNims[0] ?? "", "student");
    const place = `${studyProgramId} ${stage} ${group.entryPath}`;
    const number = (highest.get(place) ?? 0) + 1;
    highest.set(place, number);
    return {
      studyProgramId,
      entryPath: group.entryPath,
      stage,
      number,
      startsOn: group.startsOn,
    };
  });
}

export interface AddedGroup {
  id: string;
  sample: SampleMentorGroup;
}

async function addGroups(
  db: Database,
  groups: SampleMentorGroup[],
): Promise<AddedGroup[]> {
  const programIds = await programIdsByName(db);
  const stages = await stagesByNim(db);
  const toAdd = newGroups(groups, programIds, stages);
  const added = await db.insert(mentorGroups).values(toAdd).returning();
  const ids = new Map(added.map((group) => [groupKey(group), group.id]));
  return groups.map((sample, place) => ({
    id: idOf(ids, groupKey(toAdd[place] as NewGroup), "group"),
    sample,
  }));
}

async function addMembers(db: Database, groups: AddedGroup[]): Promise<void> {
  const studentIds = await studentIdsByNim(db);
  const members = groups.flatMap(({ id, sample }) =>
    sample.memberNims.map((nim) => ({
      groupId: id,
      studentId: idOf(studentIds, nim, "student"),
    })),
  );
  await db.insert(mentorGroupMembers).values(members);
}

async function addMentors(db: Database, groups: AddedGroup[]): Promise<void> {
  const samples = groups.map((group) => group.sample);
  const mentorIds = await mentorIdsByName(db, samples);
  const mentors = groups.flatMap(({ id, sample }) =>
    sample.mentors.map(({ name, ...line }) => ({
      ...line,
      groupId: id,
      mentorId: idOf(mentorIds, name, "Pengasuh"),
    })),
  );
  await db.insert(mentorGroupMentors).values(mentors);
}

/**
 * Adds the sample kelompok pengasuhan of the sample students, each with
 * its members and its mentors. The students and the sample Pengasuh
 * accounts must be there already. `day` is today on campus. Gives back
 * the groups it added.
 */
export async function addSampleMentorGroups(
  db: Database,
  sampleStudents: SampleStudent[],
  day: string,
): Promise<AddedGroup[]> {
  const groups = sampleMentorGroups(sampleStudents, day);
  if (groups.length === 0) return [];
  const added = await addGroups(db, groups);
  await addMembers(db, added);
  await addMentors(db, added);
  return added;
}
