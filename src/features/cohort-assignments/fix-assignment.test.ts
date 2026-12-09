// Sample Tahun akademik of this file: 6052 to 6052.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  accountRoles,
  cohortAssignmentGroups,
  cohortAssignments,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { isAssignmentOf } from "./assignment-writes";
import { ASK_FOR_DAY, ASK_FOR_NUMBER } from "./decree-input";
import { fixAssignment } from "./fix-assignment";
import { ALREADY_FIXED, DRAFT_CHANGED, NOT_ALLOWED_TO_FIX } from "./refusals";
import {
  addCompleteTestDraft,
  addTestDraft,
  testDraftOf,
  testGroupsOf,
} from "./test-drafts";
import { testLiveGroupsOf } from "./test-live-groups";
import {
  addTestActor,
  addTestGroupMembers,
  addTestKey,
  addTestLiveGroup,
  addTestMentorOfToday,
  addTestStudents,
} from "./test-records";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

const inTestDatabase = withTestDatabase();

const PERIOD_YEAR = 6052;

/** The penetapan of Penanaman in the period of this file. */
function keyOf(db: Database) {
  return addTestKey(db, PERIOD_YEAR);
}

const YEAR = 2052;
const FIRST_NIM = 9952000001;
const DECREE = { decreeNumber: "KEP-52/UJI/2052", effectiveOn: "2052-09-01" };
/** A complete draft stands at version 2: formed, then its mentors filled. */
async function sentInput(db: Database) {
  return { ...(await keyOf(db)), version: 2, ...DECREE };
}

/** A complete draft and the Kepala Unit who fixes it. */
async function addDraftAndHead(db: Database) {
  const draft = await addCompleteTestDraft(
    db,
    await keyOf(db),
    YEAR,
    FIRST_NIM,
    "UJITETAP",
  );
  const head = await addTestActor(db, ["head_of_unit"], "Kepala Uji Tetap");
  return { ...draft, head };
}

/** Each group of the draft as the kelompok it must become. */
async function expectedLiveGroups(db: Database) {
  const key = await keyOf(db);
  const draft = await testDraftOf(db, key);
  return draft.groups.map((group) => ({
    studyProgramId: group.studyProgramId,
    stage: key.stage,
    number: group.number,
    startsOn: DECREE.effectiveOn,
    endedAt: null,
    mentors: [{ mentorId: group.mentor?.id, startsOn: DECREE.effectiveOn }],
    studentIds: group.members.map((member) => member.id).sort(),
  }));
}

async function expectNothingFixed(db: Database, liveGroups = 0) {
  const draft = await testDraftOf(db, await keyOf(db));
  expect(draft.status).not.toBe("fixed");
  expect(draft.log.map((line) => line.action)).not.toContain("fixed");
  expect(await testLiveGroupsOf(db, YEAR)).toHaveLength(liveGroups);
}

describe("fixAssignment", () => {
  it("makes the groups of the draft the kelompok in force of its Tahapan, each with its members and its mentor from Berlaku mulai", async () => {
    await inTestDatabase(async (db) => {
      const { head } = await addDraftAndHead(db);
      const expected = await expectedLiveGroups(db);

      const fixed = await fixAssignment(db, head, await sentInput(db));

      expect(fixed).toEqual({ ok: true, value: null });
      const live = await testLiveGroupsOf(db, YEAR);
      expect(live).toHaveLength(3);
      for (const group of expected) {
        expect(live).toContainEqual(expect.objectContaining(group));
      }
      expect(await readWaitingStudents(db, EVERY_ROW, 1)).toEqual([]);
    });
  });

  it("gives each kelompok the name of its group, or none while the group kept its code", async () => {
    await inTestDatabase(async (db) => {
      const { head, large } = await addDraftAndHead(db);
      const [named, unnamed] = await testGroupsOf(db, await keyOf(db), large);
      if (!named || !unnamed) throw new Error("The draft has two groups.");
      await db
        .update(cohortAssignmentGroups)
        .set({ name: "Kelompok Uji Garuda" })
        .where(eq(cohortAssignmentGroups.id, named.id));

      await fixAssignment(db, head, await sentInput(db));

      const live = await testLiveGroupsOf(db, YEAR);
      expect(live).toContainEqual(
        expect.objectContaining({
          number: named.number,
          studyProgramId: large,
          name: "Kelompok Uji Garuda",
        }),
      );
      expect(live).toContainEqual(
        expect.objectContaining({
          number: unnamed.number,
          studyProgramId: large,
          name: null,
        }),
      );
    });
  });

  it("keeps the decree number and the day, says who fixed it, and names the kelompok each group became", async () => {
    await inTestDatabase(async (db) => {
      const { head } = await addDraftAndHead(db);

      await fixAssignment(db, head, await sentInput(db));

      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft).toMatchObject({
        status: "fixed",
        version: 3,
        savedBy: "Kepala Uji Tetap",
        ...DECREE,
      });
      expect(draft.log.map((line) => [line.action, line.by])).toContainEqual([
        "fixed",
        "Kepala Uji Tetap",
      ]);
      const liveIds = (await testLiveGroupsOf(db, YEAR)).map((g) => g.id);
      const named = await db
        .select({ liveId: cohortAssignmentGroups.mentorGroupId })
        .from(cohortAssignmentGroups)
        .where(eq(cohortAssignmentGroups.assignmentId, draft.id));
      expect(named.map((group) => group.liveId).sort()).toEqual(liveIds.sort());
    });
  });

  it.each(["submitted", "cancelled"] as const)(
    "fixes a %s penetapan as well",
    async (status) => {
      await inTestDatabase(async (db) => {
        const { head } = await addDraftAndHead(db);
        await db
          .update(cohortAssignments)
          .set({ status })
          .where(isAssignmentOf(await keyOf(db)));

        const fixed = await fixAssignment(db, head, await sentInput(db));

        expect(fixed.ok).toBe(true);
        expect(await testDraftOf(db, await keyOf(db))).toMatchObject({
          status: "fixed",
        });
      });
    },
  );

  it("does nothing without a decree number or without the day, and asks for it", async () => {
    await inTestDatabase(async (db) => {
      const { head } = await addDraftAndHead(db);

      const noNumber = await fixAssignment(db, head, {
        ...(await sentInput(db)),
        decreeNumber: null,
      });
      const noDay = await fixAssignment(db, head, {
        ...(await sentInput(db)),
        effectiveOn: null,
      });

      expect(noNumber).toEqual({ ok: false, error: ASK_FOR_NUMBER });
      expect(noDay).toEqual({ ok: false, error: ASK_FOR_DAY });
      await expectNothingFixed(db);
      expect(await testDraftOf(db, await keyOf(db))).toMatchObject({
        version: 2,
      });
    });
  });

  it("refuses a draft with a group without a mentor, sent past the switched-off button", async () => {
    await inTestDatabase(async (db) => {
      await addTestDraft(db, await keyOf(db), YEAR, FIRST_NIM, "UJITETAP");
      const head = await addTestActor(db, ["head_of_unit"]);

      const fixed = await fixAssignment(db, head, {
        ...(await sentInput(db)),
        version: 1,
      });

      expect(fixed).toEqual({
        ok: false,
        error:
          "Draf belum bisa diajukan atau ditetapkan. 3 kelompok belum punya pengasuh.",
      });
      await expectNothingFixed(db);
    });
  });

  it("refuses a fix made from an older draft, and a second fix", async () => {
    await inTestDatabase(async (db) => {
      const { head } = await addDraftAndHead(db);

      const stale = await fixAssignment(db, head, {
        ...(await sentInput(db)),
        version: 1,
      });
      await expectNothingFixed(db);
      await fixAssignment(db, head, await sentInput(db));
      const again = await fixAssignment(db, head, {
        ...(await sentInput(db)),
        version: 3,
      });

      expect(stale).toEqual(DRAFT_CHANGED);
      expect(again).toEqual(ALREADY_FIXED);
      expect(await testLiveGroupsOf(db, YEAR)).toHaveLength(3);
    });
  });

  it.each<RoleId>([
    "upk_staff",
    "director",
    "head_of_program",
    "mentor",
    "student",
  ])("refuses %s, and fixes nothing", async (role) => {
    await inTestDatabase(async (db) => {
      await addCompleteTestDraft(
        db,
        await keyOf(db),
        YEAR,
        FIRST_NIM,
        "UJITETAP",
      );
      const other = await addTestActor(db, [role], "Akun Uji Ditolak");

      expect(await fixAssignment(db, other, await sentInput(db))).toEqual(
        NOT_ALLOWED_TO_FIX,
      );
      await expectNothingFixed(db);
    });
  });
});

describe("fixAssignment, when something changed after the draft was saved", () => {
  it("refuses when a member got a kelompok some other way", async () => {
    await inTestDatabase(async (db) => {
      const { head, large } = await addDraftAndHead(db);
      const [group] = (await testDraftOf(db, await keyOf(db))).groups;
      const member = group?.members[0]?.id ?? "";
      const other = await addTestLiveGroup(db, large, {
        cohortYear: YEAR,
        number: 9,
      });
      await addTestGroupMembers(db, other, [member]);

      const fixed = await fixAssignment(db, head, await sentInput(db));

      expect(fixed.ok).toBe(false);
      expect(fixed).toMatchObject({
        error: expect.stringContaining("1 mahasiswa pada draf"),
      });
      await expectNothingFixed(db, 1);
    });
  });

  it("refuses when a member moved to another Tahapan", async () => {
    await inTestDatabase(async (db) => {
      const { head } = await addDraftAndHead(db);
      const [group] = (await testDraftOf(db, await keyOf(db))).groups;
      const moved = group?.members.slice(0, 2).map((m) => m.id) ?? [];
      for (const id of moved) {
        await db.update(students).set({ stage: 2 }).where(eq(students.id, id));
      }

      const fixed = await fixAssignment(db, head, await sentInput(db));

      expect(fixed).toMatchObject({
        ok: false,
        error: expect.stringContaining("2 mahasiswa pada draf"),
      });
      await expectNothingFixed(db);
    });
  });

  it("refuses when the program studi or the jalur of a member was changed", async () => {
    await inTestDatabase(async (db) => {
      const { head, large, small } = await addDraftAndHead(db);
      const [group] = await testGroupsOf(db, await keyOf(db), large);
      const [first, second] = group?.members.map((m) => m.id) ?? [];
      await db
        .update(students)
        .set({ studyProgramId: small })
        .where(eq(students.id, first ?? ""));
      await db
        .update(students)
        .set({ entryPath: "transfer" })
        .where(eq(students.id, second ?? ""));

      const fixed = await fixAssignment(db, head, await sentInput(db));

      expect(fixed).toEqual({
        ok: false,
        error:
          "Draf belum bisa diajukan atau ditetapkan. 2 mahasiswa pada draf sudah berganti program studi atau jalur. Pindahkan ke kelompok yang sesuai, atau unggah berkas kelompok lagi.",
      });
      await expectNothingFixed(db);
    });
  });

  it("refuses when a student of the angkatan waits for a group and is in none of the draft", async () => {
    await inTestDatabase(async (db) => {
      const { head, large } = await addDraftAndHead(db);
      await addTestStudents(db, large, 1, 9952000900, { cohortYear: YEAR });

      const fixed = await fixAssignment(db, head, await sentInput(db));

      expect(fixed).toEqual({
        ok: false,
        error:
          'Draf belum bisa diajukan atau ditetapkan. 1 mahasiswa tahapan ini belum masuk kelompok mana pun pada draf. Tambahkan lewat "Tambah anggota", atau unggah berkas kelompok lagi.',
      });
      await expectNothingFixed(db);
    });
  });

  it("refuses when a group lost its last member", async () => {
    await inTestDatabase(async (db) => {
      const { head, small } = await addDraftAndHead(db);
      await db
        .update(students)
        .set({ status: "on_leave" })
        .where(eq(students.studyProgramId, small));

      const fixed = await fixAssignment(db, head, await sentInput(db));

      expect(fixed).toEqual({
        ok: false,
        error:
          'Draf belum bisa diajukan atau ditetapkan. 1 kelompok tidak punya anggota. Isi lewat "Tambah anggota", atau hapus kelompok itu.',
      });
      await expectNothingFixed(db);
    });
  });

  it("fixes one mentor chosen for two groups, who also holds a group of another angkatan", async () => {
    await inTestDatabase(async (db) => {
      const { head, large } = await addDraftAndHead(db);
      const [first, second] = (await testDraftOf(db, await keyOf(db))).groups;
      const mentorId = first?.mentor?.id ?? "";
      await db
        .update(cohortAssignmentGroups)
        .set({ mentorId })
        .where(eq(cohortAssignmentGroups.id, second?.id ?? ""));
      const other = await addTestLiveGroup(db, large, { cohortYear: YEAR - 1 });
      await addTestMentorOfToday(db, other, mentorId);

      const fixed = await fixAssignment(db, head, await sentInput(db));

      expect(fixed).toEqual({ ok: true, value: null });
      const live = await testLiveGroupsOf(db, YEAR);
      const held = live.filter((group) =>
        group.mentors.some((line) => line.mentorId === mentorId),
      );
      expect(held).toHaveLength(2);
    });
  });

  it("refuses when a chosen mentor became Tidak aktif", async () => {
    await inTestDatabase(async (db) => {
      const { head } = await addDraftAndHead(db);
      const [group] = (await testDraftOf(db, await keyOf(db))).groups;
      await db
        .delete(accountRoles)
        .where(eq(accountRoles.accountId, group?.mentor?.id ?? ""));

      const fixed = await fixAssignment(db, head, await sentInput(db));

      expect(fixed).toMatchObject({
        ok: false,
        error: expect.stringContaining("1 pengasuh pada draf"),
      });
      await expectNothingFixed(db);
    });
  });

  it("refuses when a group in force took the number of a group of the draft", async () => {
    await inTestDatabase(async (db) => {
      const { head, large } = await addDraftAndHead(db);
      await addTestLiveGroup(db, large, { cohortYear: YEAR, number: 2 });

      const fixed = await fixAssignment(db, head, await sentInput(db));

      expect(fixed).toMatchObject({
        ok: false,
        error: expect.stringContaining("1 kelompok pada draf"),
      });
      await expectNothingFixed(db, 1);
    });
  });
});
