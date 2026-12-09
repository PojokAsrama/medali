import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { beforeAll, describe, expect, it } from "vitest";
import { MIGRATIONS_FOLDER } from "./migrate";
import { withEmptyTestDatabase } from "./test-database-alone";

/** The table change that gives each group a Tahapan. */
const GROUPS_GET_A_STAGE = "0117_groups-by-stage";

/** The table change that numbers the groups within their Tahapan. */
const GROUPS_OF_ANY_COHORT = "0118_groups-of-any-cohort";

interface JournalEntry {
  tag: string;
}

function placeOf(tag: string): number {
  const journal = JSON.parse(
    readFileSync(join(MIGRATIONS_FOLDER, "meta", "_journal.json"), "utf8"),
  ) as { entries: JournalEntry[] };
  const place = journal.entries.findIndex((entry) => entry.tag === tag);
  if (place < 0) throw new Error(`There is no table change ${tag}.`);
  return place;
}

/** Applies the table changes from `first` up to, but not, `end`. */
async function applyChanges(
  db: PostgresJsDatabase,
  first: number,
  end: number,
): Promise<void> {
  const changes = readMigrationFiles({ migrationsFolder: MIGRATIONS_FOLDER });
  for (const change of changes.slice(first, end)) {
    for (const statement of change.sql) {
      if (statement.trim() !== "") await db.execute(sql.raw(statement));
    }
  }
}

async function addProgram(db: PostgresJsDatabase): Promise<number> {
  const [program] = await db.execute<{ id: number }>(sql`
    insert into study_programs (name, code)
    values ('Program Uji Tahapan', 'D3UJI') returning id`);
  if (!program) throw new Error("The study program was not added.");
  return program.id;
}

async function addStudent(
  db: PostgresJsDatabase,
  programId: number,
  nim: string,
  stage: number,
): Promise<string> {
  const semester = stage * 2 - 1;
  const [student] = await db.execute<{ id: string }>(sql`
    insert into students
      (nim, name, study_program_id, entry_path, sex, cohort_year,
       semester, stage)
    values (${nim}, ${`Mahasiswa Uji ${nim}`}, ${programId}, 'regular',
      'female', 2030, ${semester}, ${stage})
    returning id`);
  if (!student) throw new Error("The student was not added.");
  return student.id;
}

async function addGroup(
  db: PostgresJsDatabase,
  programId: number,
  number: number,
  ended = false,
): Promise<string> {
  const [group] = await db.execute<{ id: string }>(sql`
    insert into mentor_groups
      (study_program_id, cohort_year, entry_path, number, starts_on)
    values (${programId}, 2030, 'regular', ${number}, '2030-09-01')
    returning id`);
  if (!group) throw new Error("The group was not added.");
  if (ended) {
    const [account] = await db.execute<{ id: string }>(sql`
      insert into accounts (name) values ('Akun Uji Pembatal')
      returning id`);
    await db.execute(sql`
      update mentor_groups set ended_at = now(), ended_by = ${account?.id}
      where id = ${group.id}`);
  }
  return group.id;
}

async function addMembers(
  db: PostgresJsDatabase,
  groupId: string,
  studentIds: string[],
  table: "mentor_group_members" | "mentor_group_past_members",
): Promise<void> {
  for (const studentId of studentIds) {
    await db.execute(sql`
      insert into ${sql.identifier(table)} (group_id, student_id)
      values (${groupId}, ${studentId})`);
  }
}

async function stageOf(db: PostgresJsDatabase, groupId: string) {
  const [group] = await db.execute<{ stage: number }>(sql`
    select stage from mentor_groups where id = ${groupId}`);
  return group?.stage;
}

async function membersOf(
  db: PostgresJsDatabase,
  groupId: string,
  table: "mentor_group_members" | "mentor_group_past_members",
): Promise<string[]> {
  const rows = await db.execute<{ studentId: string }>(sql`
    select student_id as "studentId" from ${sql.identifier(table)}
    where group_id = ${groupId} order by student_id`);
  return rows.map((row) => row.studentId);
}

describe("giving each group a Tahapan when it goes live", () => {
  const own = withEmptyTestDatabase("groupsbystage");
  const groups = { most: "", tie: "", ended: "", empty: "" };
  const people = { stayers: [] as string[], leaver: "", tied: [] as string[] };

  beforeAll(async () => {
    const db = own.db;
    const stageChange = placeOf(GROUPS_GET_A_STAGE);
    await applyChanges(db, 0, stageChange);
    const programId = await addProgram(db);
    people.stayers = [
      await addStudent(db, programId, "T0001", 2),
      await addStudent(db, programId, "T0002", 2),
      await addStudent(db, programId, "T0003", 2),
    ];
    people.leaver = await addStudent(db, programId, "T0004", 3);
    people.tied = [
      await addStudent(db, programId, "T0005", 3),
      await addStudent(db, programId, "T0006", 1),
    ];
    const pastOfEnded = await addStudent(db, programId, "T0007", 4);
    groups.most = await addGroup(db, programId, 1);
    groups.tie = await addGroup(db, programId, 2);
    groups.ended = await addGroup(db, programId, 3, true);
    groups.empty = await addGroup(db, programId, 4);
    await addMembers(
      db,
      groups.most,
      [...people.stayers, people.leaver],
      "mentor_group_members",
    );
    await addMembers(db, groups.tie, people.tied, "mentor_group_members");
    await addMembers(
      db,
      groups.ended,
      [pastOfEnded],
      "mentor_group_past_members",
    );
    await applyChanges(db, stageChange, stageChange + 1);
  }, 120_000);

  it("gives a group the Tahapan most of its members are in", async () => {
    expect(await stageOf(own.db, groups.most)).toBe(2);
  });

  it("takes out the members of another Tahapan and keeps that they were in it", async () => {
    expect(
      await membersOf(own.db, groups.most, "mentor_group_members"),
    ).toEqual([...people.stayers].sort());
    expect(
      await membersOf(own.db, groups.most, "mentor_group_past_members"),
    ).toEqual([people.leaver]);
  });

  it("logs each member it takes out as a move out of the group by nobody", async () => {
    const lines = await own.db.execute<{
      student_id: string;
      group_before: string;
      group_after: string | null;
      changed_by: string | null;
    }>(sql`
      select student_id, group_before, group_after, changed_by
      from mentor_group_member_changes order by student_id`);
    const expected = [
      { student_id: people.leaver, group_before: groups.most },
      { student_id: people.tied[0] ?? "", group_before: groups.tie },
    ].sort((a, b) => a.student_id.localeCompare(b.student_id));
    expect([...lines]).toEqual(
      expected.map((line) => ({
        ...line,
        group_after: null,
        changed_by: null,
      })),
    );
  });

  it("gives a group with as many members in two Tahapan the lower one", async () => {
    expect(await stageOf(own.db, groups.tie)).toBe(1);
    expect(await membersOf(own.db, groups.tie, "mentor_group_members")).toEqual(
      [people.tied[1]],
    );
  });

  it("gives an ended group the Tahapan of most of its past members", async () => {
    expect(await stageOf(own.db, groups.ended)).toBe(4);
  });

  it("gives a group that never had members Tahapan 1", async () => {
    expect(await stageOf(own.db, groups.empty)).toBe(1);
  });
});

interface StagedGroup {
  cohortYear: number;
  number: number;
  entryPath?: "regular" | "transfer";
  isEnded?: boolean;
  /** Tahapan 2 unless given. */
  stage?: number;
}

/** A kelompok of a Tahapan, 2 unless given, as kept before 0118. */
async function addStagedGroup(
  db: PostgresJsDatabase,
  programId: number,
  group: StagedGroup,
): Promise<string> {
  const { cohortYear, number, entryPath = "regular", isEnded } = group;
  const stage = group.stage ?? 2;
  const [added] = await db.execute<{ id: string }>(sql`
    insert into mentor_groups
      (study_program_id, cohort_year, entry_path, stage, number, starts_on)
    values (${programId}, ${cohortYear}, ${entryPath}, ${stage}, ${number},
      '2030-09-01')
    returning id`);
  if (!added) throw new Error("The group was not added.");
  if (isEnded) {
    await db.execute(sql`
      update mentor_groups set ended_at = now(),
        ended_by = (select id from accounts limit 1)
      where id = ${added.id}`);
  }
  return added.id;
}

/** A penetapan of Tahapan 2, fixed or not. */
async function addStageAssignment(
  db: PostgresJsDatabase,
  status: "draft" | "fixed",
): Promise<string> {
  const [startsOn, endsOn] =
    status === "fixed"
      ? ["2030-09-01", "2031-01-31"]
      : ["2031-02-01", "2031-07-31"];
  const term = status === "fixed" ? "odd" : "even";
  const [period] = await db.execute<{ id: string }>(sql`
    insert into academic_periods (start_year, term, starts_on, ends_on)
    values (2030, ${term}, ${startsOn}, ${endsOn}) returning id`);
  const fixed =
    status === "fixed" ? sql`'KEP-UJI', '2030-09-01'` : sql`null, null`;
  const [assignment] = await db.execute<{ id: string }>(sql`
    insert into cohort_assignments
      (stage, period_id, status, target_size, method, decree_number,
       effective_on, saved_at, saved_by)
    values (2, ${period?.id}, ${status}, 30, 'balanced', ${fixed}, now(),
      (select id from accounts limit 1))
    returning id`);
  if (!assignment) throw new Error("The penetapan was not added.");
  return assignment.id;
}

async function addDraftGroup(
  db: PostgresJsDatabase,
  assignmentId: string,
  programId: number,
  group: { cohortYear: number; number: number; liveId?: string },
): Promise<string> {
  const [added] = await db.execute<{ id: string }>(sql`
    insert into cohort_assignment_groups
      (assignment_id, study_program_id, entry_path, cohort_year, number,
       mentor_group_id)
    values (${assignmentId}, ${programId}, 'regular', ${group.cohortYear},
      ${group.number}, ${group.liveId ?? null})
    returning id`);
  if (!added) throw new Error("The draft group was not added.");
  return added.id;
}

async function numberOf(
  db: PostgresJsDatabase,
  table: "mentor_groups" | "cohort_assignment_groups",
  id: string,
): Promise<number | undefined> {
  const [row] = await db.execute<{ number: number }>(sql`
    select number from ${sql.identifier(table)} where id = ${id}`);
  return row?.number;
}

describe("numbering the groups within their Tahapan when it goes live", () => {
  const own = withEmptyTestDatabase("groupsrenumber");
  const live = {
    older: "",
    first: "",
    second: "",
    transfer: "",
    ended: "",
    otherStage: "",
  };
  const draft = {
    fixed: "",
    fixedOlder: "",
    fixedOther: "",
    fixedEnded: "",
    older: "",
    newer: "",
  };

  beforeAll(async () => {
    const db = own.db;
    const change = placeOf(GROUPS_OF_ANY_COHORT);
    await applyChanges(db, 0, change);
    const programId = await addProgram(db);
    await db.execute(sql`insert into accounts (name) values ('Akun Uji')`);
    live.second = await addStagedGroup(db, programId, {
      cohortYear: 2030,
      number: 2,
    });
    live.first = await addStagedGroup(db, programId, {
      cohortYear: 2030,
      number: 1,
    });
    live.older = await addStagedGroup(db, programId, {
      cohortYear: 2029,
      number: 1,
    });
    live.transfer = await addStagedGroup(db, programId, {
      cohortYear: 2030,
      number: 1,
      entryPath: "transfer",
    });
    live.ended = await addStagedGroup(db, programId, {
      cohortYear: 2029,
      number: 5,
      isEnded: true,
    });
    // Its members were mostly of Tahapan 3 when it went live.
    live.otherStage = await addStagedGroup(db, programId, {
      cohortYear: 2028,
      number: 1,
      stage: 3,
    });
    const fixed = await addStageAssignment(db, "fixed");
    draft.fixed = await addDraftGroup(db, fixed, programId, {
      cohortYear: 2030,
      number: 2,
      liveId: live.second,
    });
    draft.fixedOlder = await addDraftGroup(db, fixed, programId, {
      cohortYear: 2029,
      number: 1,
      liveId: live.older,
    });
    draft.fixedOther = await addDraftGroup(db, fixed, programId, {
      cohortYear: 2028,
      number: 1,
      liveId: live.otherStage,
    });
    draft.fixedEnded = await addDraftGroup(db, fixed, programId, {
      cohortYear: 2029,
      number: 5,
      liveId: live.ended,
    });
    const open = await addStageAssignment(db, "draft");
    draft.newer = await addDraftGroup(db, open, programId, {
      cohortYear: 2031,
      number: 1,
    });
    draft.older = await addDraftGroup(db, open, programId, {
      cohortYear: 2030,
      number: 1,
    });
    await applyChanges(db, change, change + 1);
  }, 120_000);

  it("numbers the groups in force from 1 within each Tahapan, program studi and jalur, the oldest angkatan first", async () => {
    const db = own.db;
    expect(await numberOf(db, "mentor_groups", live.older)).toBe(1);
    expect(await numberOf(db, "mentor_groups", live.first)).toBe(2);
    expect(await numberOf(db, "mentor_groups", live.second)).toBe(3);
    expect(await numberOf(db, "mentor_groups", live.transfer)).toBe(1);
  });

  it("leaves the number of an ended group", async () => {
    expect(await numberOf(own.db, "mentor_groups", live.ended)).toBe(5);
  });

  it("gives a group of a fixed penetapan the new number of its kelompok", async () => {
    expect(
      await numberOf(own.db, "cohort_assignment_groups", draft.fixed),
    ).toBe(3);
  });

  it("numbers a group of a fixed penetapan whose kelompok went to another Tahapan, or ended, after the others, so no two clash", async () => {
    const db = own.db;
    expect(await numberOf(db, "mentor_groups", live.otherStage)).toBe(1);
    expect(
      await numberOf(db, "cohort_assignment_groups", draft.fixedOlder),
    ).toBe(1);
    expect(
      await numberOf(db, "cohort_assignment_groups", draft.fixedOther),
    ).toBe(4);
    expect(
      await numberOf(db, "cohort_assignment_groups", draft.fixedEnded),
    ).toBe(5);
  });

  it("numbers the groups of a penetapan not fixed after the groups in force", async () => {
    const db = own.db;
    expect(await numberOf(db, "cohort_assignment_groups", draft.older)).toBe(4);
    expect(await numberOf(db, "cohort_assignment_groups", draft.newer)).toBe(5);
  });
});
