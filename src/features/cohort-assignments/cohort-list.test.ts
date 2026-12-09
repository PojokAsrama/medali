// Sample Tahun akademik of this file: 6045 to 6046.
import { describe, expect, it } from "vitest";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import { cohortAssignments } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { AssignmentKey } from "./assignment-key";
import { isAssignmentOf } from "./assignment-writes";
import { listStages } from "./cohort-list";
import { addFixedTestDraft, formTestDraft } from "./test-drafts";
import {
  addTestActor,
  addTestGroupMembers,
  addTestKey,
  addTestLiveGroup,
  addTestProgram,
  addTestStudents,
  onlyProgram,
} from "./test-records";
import { EVERY_ROW } from "./visible-assignments";

const inTestDatabase = withTestDatabase();

const PERIOD_YEAR = 6045;
const NEXT_PERIOD_YEAR = 6046;
const NEW_YEAR = 2045;
const OLD_YEAR = 2044;

interface Intake {
  own: number;
  other: number;
}

/**
 * Penanaman has 30 students of one program and 28 of another who wait;
 * Penumbuhan has 26 of the first program, in a group already.
 */
async function addTwoStages(db: Database): Promise<Intake> {
  const own = await addTestProgram(db, "UJIDAFTAR");
  const other = await addTestProgram(db, "UJIDAFTAR2");
  const waiting = { cohortYear: NEW_YEAR, stage: 1 };
  await addTestStudents(db, own, 30, 9945000001, waiting);
  await addTestStudents(db, other, 28, 9945000101, waiting);
  const placed = await addTestStudents(db, own, 26, 9945000201, {
    cohortYear: OLD_YEAR,
    stage: 2,
  });
  const group = await addTestLiveGroup(db, own, { cohortYear: OLD_YEAR });
  await addTestGroupMembers(db, group, placed);
  return { own, other };
}

/** Forms the groups of Penanaman in the period of this file. */
async function formPenanaman(db: Database): Promise<AssignmentKey> {
  const key = await addTestKey(db, PERIOD_YEAR, 1);
  const actor = await addTestActor(db, ["upk_staff"]);
  const formed = await formTestDraft(db, actor, { ...key, version: 0 });
  if (!formed.ok) throw new Error(formed.error);
  return key;
}

function fixPenanaman(db: Database, key: AssignmentKey) {
  return db
    .update(cohortAssignments)
    .set({
      status: "fixed",
      decreeNumber: "KEP-UJI/2045",
      effectiveOn: "2045-09-01",
    })
    .where(isAssignmentOf(key));
}

async function periodOf(db: Database, year: number): Promise<string> {
  return (await addTestKey(db, year)).periodId;
}

describe("listStages", () => {
  it("lists the four Tahapan, each not formed, counting the Aktif students who wait in it", async () => {
    await inTestDatabase(async (db) => {
      await addTwoStages(db);

      const rows = await listStages(
        db,
        EVERY_ROW,
        await periodOf(db, PERIOD_YEAR),
      );

      expect(rows).toEqual([
        { stage: 1, students: 58, status: null },
        { stage: 2, students: 0, status: null },
        { stage: 3, students: 0, status: null },
        { stage: 4, students: 0, status: null },
      ]);
    });
  });

  it("shows the status of a Tahapan with a penetapan in the period", async () => {
    await inTestDatabase(async (db) => {
      await addTwoStages(db);
      const key = await formPenanaman(db);

      const rows = await listStages(db, EVERY_ROW, key.periodId);

      expect(rows[0]).toEqual({ stage: 1, students: 58, status: "draft" });
    });
  });

  it("counts for a fixed Tahapan the Aktif members of its groups", async () => {
    await inTestDatabase(async (db) => {
      await addTwoStages(db);
      const key = await formPenanaman(db);
      await fixPenanaman(db, key);
      const late = await addTestProgram(db, "UJIDAFTAR4");
      await addTestStudents(db, late, 2, 9945000301, { cohortYear: NEW_YEAR });

      const rows = await listStages(db, EVERY_ROW, key.periodId);

      expect(rows[0]).toEqual({ stage: 1, students: 58, status: "fixed" });
    });
  });

  it("starts each Tahapan again at not formed in a new period, and keeps the old penetapan with its groups", async () => {
    await inTestDatabase(async (db) => {
      const key = await addTestKey(db, PERIOD_YEAR, 3);
      const fixed = await addFixedTestDraft(
        db,
        key,
        NEW_YEAR,
        9945000401,
        "UJIBARU",
      );
      await addTestStudents(db, fixed.small, 2, 9945000601, {
        cohortYear: NEW_YEAR,
        stage: 3,
      });

      const next = await periodOf(db, NEXT_PERIOD_YEAR);
      const rows = await listStages(db, EVERY_ROW, next);
      const old = await listStages(db, EVERY_ROW, key.periodId);

      expect(rows[2]).toEqual({ stage: 3, students: 2, status: null });
      expect(old[2]).toEqual({ stage: 3, students: 80, status: "fixed" });
    });
  });

  it("shows no penetapan made by angkatan", async () => {
    await inTestDatabase(async (db) => {
      await addTwoStages(db);
      const actor = await addTestActor(db, ["upk_staff"]);
      await db.insert(cohortAssignments).values({
        cohortYear: OLD_YEAR,
        targetSize: 30,
        method: "balanced",
        savedAt: new Date(),
        savedBy: actor.id,
      });

      const rows = await listStages(
        db,
        EVERY_ROW,
        await periodOf(db, PERIOD_YEAR),
      );

      expect(rows.map((row) => row.status)).toEqual([null, null, null, null]);
    });
  });

  it("counts for a head of a study program their own program only", async () => {
    await inTestDatabase(async (db) => {
      const { own, other } = await addTwoStages(db);
      const period = await periodOf(db, PERIOD_YEAR);

      const before = await listStages(db, onlyProgram(own), period);
      const key = await formPenanaman(db);
      const drafted = await listStages(db, onlyProgram(other), period);
      await fixPenanaman(db, key);
      const fixed = await listStages(db, onlyProgram(other), period);

      expect(before[0]).toMatchObject({ students: 30, status: null });
      expect(drafted[0]).toMatchObject({ students: 28, status: "draft" });
      expect(fixed[0]).toMatchObject({ students: 28, status: "fixed" });
    });
  });

  it("still lists the four Tahapan to a head whose program has nothing in them, with no student", async () => {
    await inTestDatabase(async (db) => {
      await addTwoStages(db);
      const key = await formPenanaman(db);
      const outside = await addTestProgram(db, "UJIDAFTAR3");
      const withoutProgram: RowLimit = {
        kind: "some",
        studyProgramIds: [],
        menteesOf: [],
        studentIds: [],
      };

      const rows = await listStages(db, onlyProgram(outside), key.periodId);
      const none = await listStages(db, withoutProgram, key.periodId);

      expect(rows.map((row) => row.students)).toEqual([0, 0, 0, 0]);
      expect(none.map((row) => row.students)).toEqual([0, 0, 0, 0]);
    });
  });
});
