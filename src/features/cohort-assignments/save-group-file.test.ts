// Sample Tahun akademik of this file: 6148 to 6148.
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { cohortAssignments } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { SentFile } from "@/files/file-check";
import { isAssignmentOf } from "./assignment-writes";
import { checkOfGroups } from "./draft-check";
import { fillDraftMentors } from "./fill-draft-mentors";
import { fixAssignment } from "./fix-assignment";
import { NO_GROUP_IN_FILE } from "./group-file";
import { ALREADY_FIXED, DRAFT_CHANGED, NOT_ALLOWED } from "./refusals";
import { saveGroupFile } from "./save-group-file";
import { readAssignment } from "./stored-assignment";
import { testDraftOf } from "./test-drafts";
import {
  addTestActor,
  addTestKey,
  addTestLiveGroup,
  addTestMentor,
  addTestProgram,
  addTestStudents,
} from "./test-records";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

const inTestDatabase = withTestDatabase();

const PERIOD_YEAR = 6148;

/** The penetapan of Penanaman in the period of this file. */
function keyOf(db: Database) {
  return addTestKey(db, PERIOD_YEAR);
}

const YEAR = 2048;
/** The key a draft is first formed with. */
async function first(db: Database) {
  return { ...(await keyOf(db)), version: 0 };
}

function csv(rows: string[][]): SentFile {
  const text = [["NIM", "Nama Kelompok"], ...rows]
    .map((cells) => cells.join(","))
    .join("\n");
  return { name: "kelompok.csv", bytes: new TextEncoder().encode(text) };
}

/** Five new students of one program studi, 9948100001 to 9948100005. */
async function addIntake(db: Database) {
  const program = await addTestProgram(db, "UJISIMPAN");
  await addTestStudents(db, program, 5, 9948100001, { cohortYear: YEAR });
  return program;
}

const THREE_IN_TWO_GROUPS = csv([
  ["9948100001", "Kelompok Melati"],
  ["9948100002", "Kelompok Anggrek"],
  ["9948100003", "Kelompok Melati"],
]);

const ALL_IN_TWO_GROUPS = csv([
  ["9948100001", "Kelompok Melati"],
  ["9948100002", "Kelompok Melati"],
  ["9948100003", "Kelompok Melati"],
  ["9948100004", "Kelompok Anggrek"],
  ["9948100005", "Kelompok Anggrek"],
]);

describe("saveGroupFile", () => {
  it("makes one group per Nama Kelompok, with the file's name, its members and no mentor", async () => {
    await inTestDatabase(async (db) => {
      const program = await addIntake(db);
      const actor = await addTestActor(db, ["upk_staff"], "Pegawai Berkas");

      const saved = await saveGroupFile(
        db,
        actor,
        await first(db),
        THREE_IN_TWO_GROUPS,
      );

      expect(saved).toEqual({ ok: true, value: 2 });
      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft).toMatchObject({
        status: "draft",
        version: 1,
        savedBy: "Pegawai Berkas",
      });
      const groups = draft.groups.map((group) => ({
        name: group.name,
        number: group.number,
        studyProgramId: group.studyProgramId,
        mentor: group.mentor,
        nims: group.members.map((member) => member.nim).sort(),
      }));
      expect(groups).toEqual([
        {
          name: "Kelompok Melati",
          number: 1,
          studyProgramId: program,
          mentor: null,
          nims: ["9948100001", "9948100003"],
        },
        {
          name: "Kelompok Anggrek",
          number: 2,
          studyProgramId: program,
          mentor: null,
          nims: ["9948100002"],
        },
      ]);
      expect(draft.log.map((line) => line.action)).toEqual(["groups_formed"]);
    });
  });

  it("saves every group and member of a file of more than 1.000 rows", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJIBANYAK");
      await addTestStudents(db, program, 1200, 9948200001, {
        cohortYear: YEAR,
      });
      const actor = await addTestActor(db, ["upk_staff"], "Pegawai Berkas");
      const rows = Array.from({ length: 1200 }, (_, index) => [
        String(9948200001 + index),
        `Kelompok ${(index % 40) + 1}`,
      ]);

      const saved = await saveGroupFile(db, actor, await first(db), csv(rows));

      expect(saved).toEqual({ ok: true, value: 40 });
      const draft = await testDraftOf(db, await keyOf(db));
      const members = draft.groups.flatMap((group) => group.members);
      expect(members).toHaveLength(1200);
    });
  });

  it("leaves the new students the file does not name without a group, held back from the penetapan", async () => {
    await inTestDatabase(async (db) => {
      await addIntake(db);
      const actor = await addTestActor(db, ["upk_staff"]);

      await saveGroupFile(db, actor, await first(db), THREE_IN_TWO_GROUPS);

      const draft = await testDraftOf(db, await keyOf(db));
      const waiting = await readWaitingStudents(db, EVERY_ROW, 1);
      expect(waiting).toHaveLength(5);
      expect(checkOfGroups(draft.groups, waiting).studentsOutside).toBe(2);
    });
  });

  it("numbers the groups after the groups of the angkatan in force", async () => {
    await inTestDatabase(async (db) => {
      const program = await addIntake(db);
      await addTestLiveGroup(db, program, { cohortYear: YEAR, number: 3 });
      const actor = await addTestActor(db, ["upk_staff"]);

      await saveGroupFile(db, actor, await first(db), THREE_IN_TWO_GROUPS);

      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft.groups.map((group) => group.number)).toEqual([4, 5]);
    });
  });

  it("replaces the whole draft, mentors included, as a draft again", async () => {
    await inTestDatabase(async (db) => {
      await addIntake(db);
      const actor = await addTestActor(db, ["upk_staff"]);
      await addTestMentor(db, { name: "Pengasuh Berkas Satu" });
      await addTestMentor(db, { name: "Pengasuh Berkas Dua" });
      await saveGroupFile(db, actor, await first(db), ALL_IN_TWO_GROUPS);
      await fillDraftMentors(db, actor, { ...(await keyOf(db)), version: 1 });

      const again = await saveGroupFile(
        db,
        actor,
        { ...(await keyOf(db)), version: 2 },
        THREE_IN_TWO_GROUPS,
      );

      expect(again).toEqual({ ok: true, value: 2 });
      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft).toMatchObject({ status: "draft", version: 3 });
      expect(draft.groups.map((group) => group.mentor)).toEqual([null, null]);
      expect(draft.groups.flatMap((group) => group.members)).toHaveLength(3);
      expect(draft.log[0]?.action).toBe("groups_reformed");
    });
  });

  it("lets the mentors be filled and the penetapan be fixed as before", async () => {
    await inTestDatabase(async (db) => {
      await addIntake(db);
      const actor = await addTestActor(db, ["upk_staff"]);
      const head = await addTestActor(db, ["head_of_unit"]);
      await addTestMentor(db, { name: "Pengasuh Berkas Satu" });
      await addTestMentor(db, { name: "Pengasuh Berkas Dua" });
      await saveGroupFile(db, actor, await first(db), ALL_IN_TWO_GROUPS);

      const filled = await fillDraftMentors(db, actor, {
        ...(await keyOf(db)),
        version: 1,
      });
      const fixed = await fixAssignment(db, head, {
        ...(await keyOf(db)),
        version: 2,
        decreeNumber: "KEP-BERKAS/2048",
        effectiveOn: "2048-09-01",
      });

      expect(filled.ok).toBe(true);
      expect(fixed.ok).toBe(true);
      expect(await readWaitingStudents(db, EVERY_ROW, 1)).toEqual([]);
    });
  });

  it("refuses a key shown with an older draft, and changes nothing", async () => {
    await inTestDatabase(async (db) => {
      await addIntake(db);
      const actor = await addTestActor(db, ["upk_staff"]);
      await saveGroupFile(db, actor, await first(db), ALL_IN_TWO_GROUPS);

      const stale = await saveGroupFile(
        db,
        actor,
        await first(db),
        THREE_IN_TWO_GROUPS,
      );

      expect(stale).toEqual(DRAFT_CHANGED);
      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft.version).toBe(1);
      expect(draft.groups.flatMap((group) => group.members)).toHaveLength(5);
    });
  });

  it("refuses a fixed angkatan, and changes nothing", async () => {
    await inTestDatabase(async (db) => {
      await addIntake(db);
      const actor = await addTestActor(db, ["upk_staff"]);
      await saveGroupFile(db, actor, await first(db), ALL_IN_TWO_GROUPS);
      await db
        .update(cohortAssignments)
        .set({
          status: "fixed",
          decreeNumber: "KEP-BERKAS/2048",
          effectiveOn: "2048-09-01",
        })
        .where(isAssignmentOf(await keyOf(db)));

      const again = await saveGroupFile(
        db,
        actor,
        { ...(await keyOf(db)), version: 1 },
        THREE_IN_TWO_GROUPS,
      );

      expect(again).toEqual(ALREADY_FIXED);
      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft).toMatchObject({ status: "fixed", version: 1 });
    });
  });

  it("refuses a file that keeps no group, and saves nothing", async () => {
    await inTestDatabase(async (db) => {
      await addIntake(db);
      const actor = await addTestActor(db, ["upk_staff"]);

      const saved = await saveGroupFile(
        db,
        actor,
        await first(db),
        csv([["9948199999", "Kelompok Melati"]]),
      );

      expect(saved).toEqual({ ok: false, error: NO_GROUP_IN_FILE });
      expect(await readAssignment(db, EVERY_ROW, await keyOf(db))).toBeNull();
    });
  });

  it.each<RoleId>(["director", "head_of_program", "mentor", "student"])(
    "refuses %s, and saves nothing",
    async (role) => {
      await inTestDatabase(async (db) => {
        await addIntake(db);
        const actor = await addTestActor(db, [role]);

        const saved = await saveGroupFile(
          db,
          actor,
          await first(db),
          ALL_IN_TWO_GROUPS,
        );

        expect(saved).toEqual(NOT_ALLOWED);
        expect(await readAssignment(db, EVERY_ROW, await keyOf(db))).toBeNull();
      });
    },
  );

  it.each<RoleId>(["head_of_unit", "upk_staff"])(
    "lets %s save a file",
    async (role) => {
      await inTestDatabase(async (db) => {
        await addIntake(db);
        const actor = await addTestActor(db, [role]);

        const saved = await saveGroupFile(
          db,
          actor,
          await first(db),
          ALL_IN_TWO_GROUPS,
        );

        expect(saved.ok).toBe(true);
      });
    },
  );
});
