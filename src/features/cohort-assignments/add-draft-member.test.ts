// Sample Tahun akademik of this file: 6036 to 6036.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addDraftMember } from "./add-draft-member";
import { cancelAssignment } from "./cancel-assignment";
import { checkOfGroups } from "./draft-check";
import { fixAssignment } from "./fix-assignment";
import { groupProgramLabel, MIXED_LABEL } from "./group-program";
import { DRAFT_CHANGED, NOT_ALLOWED, OTHER_COHORT } from "./refusals";
import { sexCounts } from "./sex-counts";
import {
  addCompleteTestDraft,
  fixTestDraft,
  testDraftOf,
  testGroupsOf,
} from "./test-drafts";
import { testLiveGroupsOf } from "./test-live-groups";
import {
  addTestActor,
  addTestGroupMembers,
  addTestKey,
  addTestLiveGroup,
  addTestStudents,
} from "./test-records";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

const inTestDatabase = withTestDatabase();

const PERIOD_YEAR = 6036;

/** The penetapan of Penanaman in the period of this file. */
function keyOf(db: Database) {
  return addTestKey(db, PERIOD_YEAR);
}

const YEAR = 2036;
const FIRST_NIM = 9983300001;
/** A complete draft stands at version 2: formed, then its mentors filled. */
async function sentKey(db: Database) {
  return { ...(await keyOf(db)), version: 2 };
}

/** A complete draft, a student of its Pajak group and its Akuntansi group. */
async function addDraft(db: Database) {
  const draft = await addCompleteTestDraft(
    db,
    await keyOf(db),
    YEAR,
    FIRST_NIM,
    "UJIANGGOTA",
  );
  const [pajak] = await testGroupsOf(db, await keyOf(db), draft.large);
  const [akuntansi] = await testGroupsOf(db, await keyOf(db), draft.small);
  const studentId = pajak?.members[0]?.id;
  if (!pajak || !akuntansi || !studentId) {
    throw new Error("The draft has not the groups the check needs.");
  }
  return { ...draft, pajak, akuntansi, studentId };
}

async function groupOf(db: Database, groupId: string) {
  const draft = await testDraftOf(db, await keyOf(db));
  const group = draft.groups.find((one) => one.id === groupId);
  if (!group) throw new Error("The group is not of the draft.");
  return group;
}

async function checkNow(db: Database) {
  const draft = await testDraftOf(db, await keyOf(db));
  const waiting = await readWaitingStudents(db, EVERY_ROW, 1);
  return checkOfGroups(draft.groups, waiting);
}

describe("addDraftMember", () => {
  it("moves a student of a group of another program studi to this one, and both groups' counts change", async () => {
    await inTestDatabase(async (db) => {
      const { actor, pajak, akuntansi, studentId } = await addDraft(db);
      const before = sexCounts(akuntansi.members);

      const added = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId,
        toGroupId: akuntansi.id,
      });

      expect(added).toEqual({ ok: true, value: null });
      const from = await groupOf(db, pajak.id);
      const to = await groupOf(db, akuntansi.id);
      expect(from.members).toHaveLength(29);
      expect(to.members).toHaveLength(21);
      const moved = to.members.find((member) => member.id === studentId);
      const after = sexCounts(to.members);
      expect(after.male + after.female).toBe(before.male + before.female + 1);
      expect(moved?.placedIn).toEqual({
        studyProgramId: pajak.studyProgramId,
        entryPath: "regular",
      });
      expect(groupProgramLabel(to)).toBe(MIXED_LABEL);
      expect(to.studyProgramId).toBe(akuntansi.studyProgramId);
      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft.version).toBe(3);
      expect(draft.log[0]?.action).toBe("draft_saved");
    });
  });

  it("keeps the draft complete, and Tetapkan makes the mixed group a kelompok with the student in it", async () => {
    await inTestDatabase(async (db) => {
      const { actor, akuntansi, studentId } = await addDraft(db);
      const head = await addTestActor(
        db,
        ["head_of_unit"],
        "Kepala Uji Campur",
      );
      await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId,
        toGroupId: akuntansi.id,
      });

      expect((await checkNow(db)).isComplete).toBe(true);
      const fixed = await fixAssignment(db, head, {
        ...(await keyOf(db)),
        version: 3,
        decreeNumber: "KEP-UJIANGGOTA",
        effectiveOn: `${YEAR}-09-01`,
      });

      expect(fixed).toEqual({ ok: true, value: null });
      const live = await testLiveGroupsOf(db, YEAR);
      const mixed = live.find(
        (group) => group.studyProgramId === akuntansi.studyProgramId,
      );
      expect(mixed?.studentIds).toContain(studentId);
    });
  });

  it("still holds the draft back once the student's own program studi changed after the move, also after a cancel", async () => {
    await inTestDatabase(async (db) => {
      const { actor, akuntansi, studentId, head } = await addDraft(db).then(
        async (draft) => ({
          ...draft,
          head: await addTestActor(db, ["head_of_unit"], "Kepala Uji Batal"),
        }),
      );
      await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId,
        toGroupId: akuntansi.id,
      });
      await fixAssignment(db, head, {
        ...(await keyOf(db)),
        version: 3,
        decreeNumber: "KEP-UJIANGGOTA",
        effectiveOn: `${YEAR}-09-01`,
      });
      const cancelled = await cancelAssignment(db, head, {
        ...(await keyOf(db)),
        version: 4,
      });
      expect(cancelled.ok).toBe(true);
      expect((await checkNow(db)).membersInWrongGroup).toBe(0);

      await db
        .update(students)
        .set({ entryPath: "transfer" })
        .where(eq(students.id, studentId));

      const check = await checkNow(db);
      expect(check.membersInWrongGroup).toBe(1);
      expect(check.isComplete).toBe(false);
    });
  });

  it("adds a waiting student of the Tahapan who is in no group of the draft", async () => {
    await inTestDatabase(async (db) => {
      const { actor, akuntansi } = await addDraft(db);
      const [newcomer] = await addTestStudents(
        db,
        akuntansi.studyProgramId,
        1,
        FIRST_NIM + 500,
        { cohortYear: YEAR },
      );
      if (!newcomer) throw new Error("The student was not added.");
      expect((await checkNow(db)).studentsOutside).toBe(1);

      const added = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId: newcomer,
        toGroupId: akuntansi.id,
      });

      expect(added).toEqual({ ok: true, value: null });
      const to = await groupOf(db, akuntansi.id);
      expect(to.members.map((member) => member.id)).toContain(newcomer);
      expect(
        to.members.find((member) => member.id === newcomer)?.placedIn,
      ).toBeNull();
      expect((await checkNow(db)).studentsOutside).toBe(0);
    });
  });

  it("refuses a student in no group who is of another Tahapan, or in a kelompok already", async () => {
    await inTestDatabase(async (db) => {
      const { actor, akuntansi } = await addDraft(db);
      const [other] = await addTestStudents(
        db,
        akuntansi.studyProgramId,
        1,
        FIRST_NIM + 501,
        { cohortYear: YEAR, stage: 2 },
      );
      if (!other) throw new Error("The student was not added.");
      const [grouped] = await addTestStudents(
        db,
        akuntansi.studyProgramId,
        1,
        FIRST_NIM + 502,
        { cohortYear: YEAR },
      );
      if (!grouped) throw new Error("The student was not added.");
      const live = await addTestLiveGroup(db, akuntansi.studyProgramId, {
        cohortYear: YEAR,
      });
      await addTestGroupMembers(db, live, [grouped]);

      const added = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId: other,
        toGroupId: akuntansi.id,
      });
      const inGroup = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId: grouped,
        toGroupId: akuntansi.id,
      });

      expect(added.ok).toBe(false);
      expect(inGroup.ok).toBe(false);
      expect((await groupOf(db, akuntansi.id)).members).toHaveLength(20);
    });
  });

  it("refuses a student of another angkatan, added or moved, and holds back a draft whose member is of another angkatan than the group", async () => {
    await inTestDatabase(async (db) => {
      const { actor, pajak, akuntansi, studentId } = await addDraft(db);
      const [older] = await addTestStudents(
        db,
        akuntansi.studyProgramId,
        1,
        FIRST_NIM + 503,
        { cohortYear: YEAR - 1 },
      );
      if (!older) throw new Error("The student was not added.");
      await db
        .update(students)
        .set({ cohortYear: YEAR - 1 })
        .where(eq(students.id, studentId));

      const added = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId: older,
        toGroupId: akuntansi.id,
      });
      const moved = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId,
        toGroupId: akuntansi.id,
      });

      expect(added).toEqual(OTHER_COHORT);
      expect(moved).toEqual(OTHER_COHORT);
      expect((await groupOf(db, akuntansi.id)).members).toHaveLength(20);
      expect((await groupOf(db, pajak.id)).members).toHaveLength(30);
      const check = await checkNow(db);
      expect(check.membersInOtherCohort).toBe(1);
      expect(check.isComplete).toBe(false);
    });
  });

  it("refuses the group the student is in, a student in no group, and a group not of the draft", async () => {
    await inTestDatabase(async (db) => {
      const { actor, pajak, akuntansi, studentId } = await addDraft(db);

      const same = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId,
        toGroupId: pajak.id,
      });
      const nobody = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId: "11111111-1111-4111-8111-111111111111",
        toGroupId: akuntansi.id,
      });
      const unknown = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId,
        toGroupId: "11111111-1111-4111-8111-111111111111",
      });

      expect(same.ok).toBe(false);
      expect(nobody.ok).toBe(false);
      expect(unknown.ok).toBe(false);
      expect((await groupOf(db, akuntansi.id)).members).toHaveLength(20);
      expect((await testDraftOf(db, await keyOf(db))).version).toBe(2);
    });
  });

  it("moves a student to a group of the other jalur and keeps their own jalur", async () => {
    await inTestDatabase(async (db) => {
      const { actor, pajak, akuntansi, studentId } = await addDraft(db);
      await db
        .update(students)
        .set({ entryPath: "transfer" })
        .where(eq(students.id, studentId));

      const added = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId,
        toGroupId: akuntansi.id,
      });

      expect(added).toEqual({ ok: true, value: null });
      const to = await groupOf(db, akuntansi.id);
      const moved = to.members.find((member) => member.id === studentId);
      expect(moved?.placedIn).toEqual({
        studyProgramId: pajak.studyProgramId,
        entryPath: "transfer",
      });
    });
  });

  it("refuses a move made from an older draft", async () => {
    await inTestDatabase(async (db) => {
      const { actor, akuntansi, studentId } = await addDraft(db);

      const stale = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        version: 1,
        studentId,
        toGroupId: akuntansi.id,
      });

      expect(stale).toEqual(DRAFT_CHANGED);
      expect((await groupOf(db, akuntansi.id)).members).toHaveLength(20);
    });
  });

  it.each<RoleId>(["director", "head_of_program", "mentor"])(
    "refuses %s, and moves nobody",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { akuntansi, studentId } = await addDraft(db);
        const other = await addTestActor(db, [role], "Akun Uji Ditolak");

        const added = await addDraftMember(db, other, {
          ...(await sentKey(db)),
          studentId,
          toGroupId: akuntansi.id,
        });

        expect(added).toEqual(NOT_ALLOWED);
        expect((await groupOf(db, akuntansi.id)).members).toHaveLength(20);
      });
    },
  );

  it("refuses a fixed Tahapan", async () => {
    await inTestDatabase(async (db) => {
      const { actor, akuntansi, studentId } = await addDraft(db);
      await fixTestDraft(db, await keyOf(db));

      const added = await addDraftMember(db, actor, {
        ...(await sentKey(db)),
        studentId,
        toGroupId: akuntansi.id,
      });

      expect(added.ok).toBe(false);
    });
  });
});
