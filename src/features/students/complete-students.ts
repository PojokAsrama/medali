import { sql } from "drizzle-orm";
import { toSnakeCase } from "drizzle-orm/casing";
import { settleCompanionDuties } from "@/db/companion-duty";
import type { Database } from "@/db/connect";
import { emailChanges, sessions } from "@/db/schema";
import { settleChosenDorms } from "@/dorms/chosen-dorm";
import { leaveGroupsOfOtherStage } from "@/mentoring/leave-other-stage-groups";
import { addStudentAccounts } from "./add-student";
import { emailChangeOf } from "./email-change";
import type { UpdateRow } from "./student-file";
import type { StudentInput } from "./student-input";

type Sex = StudentInput["sex"];

/** The rows saved at once: a file may hold thousands. */
const ROWS_PER_SAVE = 1000;

/** The fields of a row, named as the columns of the students table. */
function columnsOf(fields: UpdateRow["update"]["fields"]) {
  return Object.fromEntries(
    Object.entries(fields).map(([field, value]) => [toSnakeCase(field), value]),
  );
}

/**
 * Saves these rows over their students in one request, each only while
 * its student is as the check found them, and raises the version of the
 * record. A field the row does not fill keeps what the student has.
 * Gives the jenis kelamin of each student saved, by id.
 */
async function saveFields(
  db: Database,
  rows: UpdateRow[],
): Promise<Map<string, Sex>> {
  const sent = rows.map(({ student, update }) => ({
    id: student.id,
    version: student.version,
    fields: columnsOf(update.fields),
  }));
  const saved = await db.execute<{ id: string; sex: Sex }>(sql`
    update students as s
    set (religion, birth_date, birth_place, class_name, province, origin_agency,
        status, semester, stage, semester_in_stage, semester_set_on) = (
        select r.religion, r.birth_date, r.birth_place, r.class_name,
          r.province, r.origin_agency, r.status, r.semester, r.stage,
          r.semester_in_stage, r.semester_set_on
        from jsonb_populate_record(s, e.row -> 'fields') as r
      ),
      version = s.version + 1
    from jsonb_array_elements(${JSON.stringify(sent)}::jsonb) as e(row)
    where s.id = (e.row ->> 'id')::uuid
      and s.version = (e.row ->> 'version')::int
      and s.deleted_at is null
    returning s.id, s.sex`);
  return new Map(saved.map(({ id, sex }) => [id, sex]));
}

/**
 * What follows a change on the form follows it here too: a kakak
 * pendamping duty that no longer fits ends, for a student whose status or
 * Tahapan changed, judged on the day the file set it; a dorm chosen by
 * hand ends for a student whose status changed. Each is settled all at
 * once.
 */
async function settleChanges(
  db: Database,
  rows: UpdateRow[],
  sexes: ReadonlyMap<string, Sex>,
): Promise<void> {
  const changedStatus = rows.flatMap(({ student, update }) => {
    const { status } = update.fields;
    const sex = sexes.get(student.id);
    if (status === undefined || sex === undefined) return [];
    return [{ id: student.id, status, sex }];
  });
  // A changed status or Tahapan comes with the day the file set it on.
  const days = new Map<string, string[]>();
  for (const { student, update } of rows) {
    const day = update.fields.semesterSetOn;
    if (day === undefined) continue;
    days.set(day, [...(days.get(day) ?? []), student.id]);
  }
  for (const [day, ids] of days) {
    await settleCompanionDuties(db, ids, day);
  }
  await settleChosenDorms(db, changedStatus);
}

/**
 * Puts each address on its account in one request, logs each change as
 * the work of the account `by`, and ends the open sign-ins of an account
 * whose address was changed or taken away, as one change on the form does.
 */
async function putEmailsOn(
  db: Database,
  emails: { accountId: string; email: string }[],
  by: string,
): Promise<void> {
  if (emails.length === 0) return;
  const before = await db.execute<{ id: string; email: string | null }>(sql`
    update accounts as a
    set email = e.email
    from jsonb_to_recordset(${JSON.stringify(emails)}::jsonb)
      as e("accountId" uuid, email text),
      accounts as old
    where a.id = e."accountId" and old.id = a.id
    returning a.id, old.email`);
  const emailBefore = new Map(before.map(({ id, email }) => [id, email]));
  const changes = emails.flatMap(({ accountId, email }) => {
    if (!emailBefore.has(accountId)) {
      throw new Error("A student account is not there.");
    }
    const change = emailChangeOf(emailBefore.get(accountId) ?? null, email);
    return change ? [{ accountId, changedBy: by, ...change }] : [];
  });
  if (changes.length > 0) await db.insert(emailChanges).values(changes);
  const signedOut = changes
    .filter(({ action }) => action !== "added")
    .map(({ accountId }) => accountId);
  if (signedOut.length === 0) return;
  await db.execute(
    sql`delete from ${sessions} where ${sessions.accountId} = any(${sql.param(signedOut)}::uuid[])`,
  );
}

/**
 * Saves each row of a file over the data of its registered student, and
 * raises the version of the record. A student who is no longer as the
 * check found them, changed or removed since, is left as that change left
 * them: the version is what tells. A student whose Tahapan the row
 * changes leaves a group of the old one, as the work of `by`. The row's
 * address goes on the student's account, and a student with no account
 * gets one with it. Each address is logged as the work of the account
 * `by`. Gives the NIMs of the students saved.
 *
 * The rows are saved a thousand at a time, in a few requests each, so a
 * file of thousands of students does not wait on the database for each.
 */
export async function completeStudents(
  db: Database,
  rows: UpdateRow[],
  by: string,
): Promise<string[]> {
  const completed: string[] = [];
  for (let start = 0; start < rows.length; start += ROWS_PER_SAVE) {
    const part = rows.slice(start, start + ROWS_PER_SAVE);
    completed.push(...(await completePart(db, part, by)));
  }
  return completed;
}

async function completePart(
  db: Database,
  rows: UpdateRow[],
  by: string,
): Promise<string[]> {
  const saved = await saveFields(db, rows);
  const kept = rows.filter(({ student }) => saved.has(student.id));
  await settleChanges(db, kept, saved);
  const newStage = kept.filter(
    ({ update }) => update.fields.stage !== undefined,
  );
  await leaveGroupsOfOtherStage(
    db,
    newStage.map(({ student }) => student.id),
    by,
  );
  await putEmailsOn(
    db,
    kept.flatMap(({ student, update }) =>
      student.accountId !== null && update.email !== null
        ? [{ accountId: student.accountId, email: update.email }]
        : [],
    ),
    by,
  );
  await addStudentAccounts(
    db,
    kept.flatMap(({ student, update }) =>
      student.accountId === null && update.email !== null
        ? [{ id: student.id, name: student.name, email: update.email }]
        : [],
    ),
    by,
  );
  return kept.map(({ student }) => student.nim);
}
