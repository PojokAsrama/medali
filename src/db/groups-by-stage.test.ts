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
