// Sample Tahun akademik of this file: 6149 to 6149.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  CLASSES_CHANGED,
  NO_CLASS_TO_GROUP,
  NOBODY_WAITS,
} from "./class-groups";
import type { DraftKey } from "./draft-change-input";
import { fillDraftMentors } from "./fill-draft-mentors";
import { fixAssignment } from "./fix-assignment";
import { DRAFT_CHANGED, NOT_ALLOWED } from "./refusals";
import { markOf, readClassSplit, saveClassGroups } from "./save-class-groups";
import { readAssignment } from "./stored-assignment";
import { testDraftOf } from "./test-drafts";
import {
  addTestActor,
  addTestKey,
  addTestMentor,
  addTestProgram,
  addTestStudents,
  type TestActor,
} from "./test-records";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

const inTestDatabase = withTestDatabase();

const YEAR = 2049;

/** The penetapan of Penanaman in the period of this file. */
function keyOf(db: Database) {
  return addTestKey(db, 6149);
}

/** The key a draft is first formed with. */
async function first(db: Database) {
  return { ...(await keyOf(db)), version: 0 };
}

/** Two students of UJI 1-01, 9948300001 on, and three of UJI 1-02, 9948300011 on. */
async function addClasses(db: Database) {
  const program = await addTestProgram(db, "UJIKELAS");
  const one = { cohortYear: YEAR, className: "UJI 1-01" };
  const two = { cohortYear: YEAR, className: "UJI 1-02" };
  await addTestStudents(db, program, 2, 9948300001, one);
  await addTestStudents(db, program, 3, 9948300011, two);
  return program;
}

/** Presses "Lihat pembagian" and then "Simpan". */
async function saveShown(db: Database, actor: TestActor, key: DraftKey) {
  const shown = await readClassSplit(db, actor, key);
  const mark = shown.ok ? markOf(shown.value) : "";
  return saveClassGroups(db, actor, key, mark);
}

async function draftNames(db: Database) {
  const draft = await testDraftOf(db, await keyOf(db));
  return draft.groups.map((group) => [group.name, group.members.length]);
}

describe("saveClassGroups", () => {
  it("makes a draft with one group per class, and no mentor", async () => {
    await inTestDatabase(async (db) => {
      const program = await addClasses(db);
      const loose = { cohortYear: YEAR, className: null };
      await addTestStudents(db, program, 1, 9948300021, loose);
      const actor = await addTestActor(db, ["upk_staff"]);

      const saved = await saveShown(db, actor, await first(db));

      expect(saved).toEqual({ ok: true, value: 2 });
      expect(await draftNames(db)).toEqual([
        ["UJI 1-01", 2],
        ["UJI 1-02", 3],
      ]);
      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft.groups.map((group) => group.mentor)).toEqual([null, null]);
      expect(draft.groups.map((group) => group.number)).toEqual([1, 2]);
    });
  });

  it("can be fixed, and a later change of class moves nobody", async () => {
    await inTestDatabase(async (db) => {
      await addClasses(db);
      const actor = await addTestActor(db, ["upk_staff"]);
      const head = await addTestActor(db, ["head_of_unit"]);
      await addTestMentor(db, { name: "Pengasuh Kelas Satu" });
      await addTestMentor(db, { name: "Pengasuh Kelas Dua" });
      await saveShown(db, actor, await first(db));
      const key = await keyOf(db);
      await fillDraftMentors(db, actor, { ...key, version: 1 });

      const fixed = await fixAssignment(db, head, {
        ...key,
        version: 2,
        decreeNumber: "KEP-KELAS/2049",
        effectiveOn: "2049-09-01",
      });
      await db
        .update(students)
        .set({ className: "UJI 1-02" })
        .where(eq(students.nim, "9948300001"));

      expect(fixed.ok).toBe(true);
      expect(await readWaitingStudents(db, EVERY_ROW, 1)).toEqual([]);
      expect(await draftNames(db)).toEqual([
        ["UJI 1-01", 2],
        ["UJI 1-02", 3],
      ]);
    });
  });

  it("replaces the whole draft, and refuses an older one", async () => {
    await inTestDatabase(async (db) => {
      await addClasses(db);
      const actor = await addTestActor(db, ["upk_staff"]);
      await saveShown(db, actor, await first(db));

      const stale = await saveShown(db, actor, await first(db));
      const again = await saveShown(db, actor, {
        ...(await keyOf(db)),
        version: 1,
      });

      expect(stale).toEqual(DRAFT_CHANGED);
      expect(again).toEqual({ ok: true, value: 2 });
      expect(await draftNames(db)).toHaveLength(2);
    });
  });

  it("refuses a Tahapan whose waiting students have no class", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJITANPA");
      await addTestStudents(db, program, 2, 9948300031, { cohortYear: YEAR });
      const actor = await addTestActor(db, ["upk_staff"]);

      const saved = await saveShown(db, actor, await first(db));

      expect(saved).toEqual({ ok: false, error: NO_CLASS_TO_GROUP });
      expect(await readClassSplit(db, actor, await keyOf(db))).toEqual(saved);
      expect(await readAssignment(db, EVERY_ROW, await keyOf(db))).toBeNull();
    });
  });

  it("refuses classes that changed since they were shown", async () => {
    await inTestDatabase(async (db) => {
      await addClasses(db);
      const actor = await addTestActor(db, ["upk_staff"]);
      const shown = await readClassSplit(db, actor, await keyOf(db));
      if (!shown.ok) throw new Error(shown.error);
      await db
        .update(students)
        .set({ className: "UJI 1-02" })
        .where(eq(students.nim, "9948300001"));

      const saved = await saveClassGroups(
        db,
        actor,
        await first(db),
        markOf(shown.value),
      );

      expect(saved).toEqual({ ok: false, error: CLASSES_CHANGED });
      expect(await readAssignment(db, EVERY_ROW, await keyOf(db))).toBeNull();
    });
  });

  it("says so when nobody waits for a group", async () => {
    await inTestDatabase(async (db) => {
      const actor = await addTestActor(db, ["upk_staff"]);

      expect(await readClassSplit(db, actor, await keyOf(db))).toEqual({
        ok: false,
        error: NOBODY_WAITS,
      });
    });
  });

  it.each<RoleId>(["director", "head_of_program", "mentor", "student"])(
    "refuses %s the split and the save, and saves nothing",
    async (role) => {
      await inTestDatabase(async (db) => {
        await addClasses(db);
        const actor = await addTestActor(db, [role]);

        const saved = await saveShown(db, actor, await first(db));

        expect(await readClassSplit(db, actor, await keyOf(db))).toEqual(
          NOT_ALLOWED,
        );
        expect(saved).toEqual(NOT_ALLOWED);
        expect(await readAssignment(db, EVERY_ROW, await keyOf(db))).toBeNull();
      });
    },
  );

  it.each<RoleId>(["head_of_unit", "upk_staff"])(
    "lets %s save",
    async (role) => {
      await inTestDatabase(async (db) => {
        await addClasses(db);
        const actor = await addTestActor(db, [role]);
        const saved = await saveShown(db, actor, await first(db));
        expect(saved.ok).toBe(true);
      });
    },
  );
});
