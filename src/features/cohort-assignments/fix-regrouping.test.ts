// Sample Tahun akademik of this file: 8113 to 8113.
import { eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  accountRoles,
  accounts,
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroupPastMembers,
  mentorGroups,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { AssignmentKey } from "./assignment-key";
import { cancelAssignment } from "./cancel-assignment";
import { chooseOldGroups } from "./choose-old-groups";
import { listStages } from "./cohort-list";
import { fillDraftMentors } from "./fill-draft-mentors";
import { fixAssignment } from "./fix-assignment";
import { NO_OLD_GROUP_LEFT } from "./fix-regrouping";
import { hasUnfinishedRegrouping } from "./later-regrouping";
import { ALREADY_FIXED, DRAFT_CHANGED, NO_REGROUPING } from "./refusals";
import {
  readRegroupRounds,
  shownRounds,
  unfinishedRound,
} from "./regroup-rounds";
import { replaceDraft } from "./replace-draft";
import { readTakenNames } from "./taken-names";
import { testDraftOf } from "./test-drafts";
import { placeTestMember } from "./test-live-groups";
import { addTestActor } from "./test-records";
import {
  addTestGroupsInForce,
  chooseTestGroups,
  fixFormedRegrouping,
  fixTestRegrouping,
  formTestRegrouping,
  type TestRegrouping,
  testVersionOf,
} from "./test-regroup";
import { EVERY_ROW } from "./visible-assignments";

const inTestDatabase = withTestDatabase();

const DAY = "2041-10-20";
const DONE = { ok: true, value: null };

function addGroups(db: Database): Promise<TestRegrouping> {
  return addTestGroupsInForce(db, 8113, 9995130001, "UJIROMBAK3");
}

async function addFixed(db: Database): Promise<TestRegrouping> {
  const made = await addGroups(db);
  await fixTestRegrouping(db, made, DAY);
  return made;
}

async function membersOf(db: Database, groupId: string): Promise<string[]> {
  const rows = await db
    .select({ id: mentorGroupMembers.studentId })
    .from(mentorGroupMembers)
    .where(eq(mentorGroupMembers.groupId, groupId));
  return rows.map((row) => row.id).sort();
}

function pastOf(db: Database, groupId: string) {
  return db
    .select()
    .from(mentorGroupPastMembers)
    .where(eq(mentorGroupPastMembers.groupId, groupId));
}

async function groupOf(db: Database, groupId: string) {
  const [group] = await db
    .select()
    .from(mentorGroups)
    .where(eq(mentorGroups.id, groupId));
  if (!group) throw new Error("The group is missing.");
  return group;
}

async function newGroupsOf(db: Database, assignmentId: string) {
  return db
    .select()
    .from(mentorGroups)
    .where(eq(mentorGroups.formedIn, assignmentId));
}

async function cancel(
  db: Database,
  made: TestRegrouping,
  key: AssignmentKey = made.regroupKey,
) {
  const version = await testVersionOf(db, key);
  return cancelAssignment(db, made.head, { ...key, version });
}

/** Pegawai UPK unticks every group of a regrouping, and saves. */
async function untickAll(
  db: Database,
  made: TestRegrouping,
  key: AssignmentKey,
): Promise<void> {
  const version = await testVersionOf(db, key);
  await chooseTestGroups(db, { ...made, regroupKey: key }, [], version);
}

async function readyToFix(db: Database, made: TestRegrouping) {
  return {
    ...made.regroupKey,
    version: await testVersionOf(db, made.regroupKey),
    decreeNumber: "KEP-1",
    effectiveOn: null,
    reason: "Kelas berubah.",
  };
}

describe("fixAssignment of a regrouping", () => {
  it("moves everyone that day, keeps the old groups with their members, and leaves the others alone", async () => {
    await inTestDatabase(async (db) => {
      const made = await addGroups(db);
      const before = await membersOf(db, made.first);
      const untouched = await membersOf(db, made.second);
      const [onLeave] = before;
      if (!onLeave) throw new Error("The group has no members.");
      await db
        .update(students)
        .set({ status: "on_leave" })
        .where(eq(students.id, onLeave));

      await fixTestRegrouping(db, made, DAY);

      const draft = await testDraftOf(db, made.regroupKey);
      expect(draft).toMatchObject({
        status: "fixed",
        effectiveOn: DAY,
        reason: "Kelas akademik berubah.",
      });
      const old = await groupOf(db, made.first);
      expect(old.endedAt).toBeInstanceOf(Date);
      expect(old.endedBy).toBe(made.head.id);
      const past = await pastOf(db, made.first);
      expect(past.map((one) => one.studentId).sort()).toEqual(before);
      expect(past.every((one) => one.regroupedIn === draft.id)).toBe(true);
      const mentors = await db
        .select()
        .from(mentorGroupMentors)
        .where(eq(mentorGroupMentors.groupId, made.first));
      expect(mentors.map((line) => line.endsOn)).toEqual([null]);
      const formed = await newGroupsOf(db, draft.id);
      expect(formed.map((group) => group.startsOn)).toEqual([DAY, DAY]);
      const placed = await Promise.all(
        formed.map((group) => membersOf(db, group.id)),
      );
      expect(placed.flat()).toHaveLength(49);
      expect(placed.flat()).not.toContain(onLeave);
      expect(await membersOf(db, made.second)).toEqual(untouched);
      expect((await groupOf(db, made.second)).endedAt).toBeNull();
    });
  });

  it("counts the students of the new groups in the list of Tahapan", async () => {
    await inTestDatabase(async (db) => {
      const made = await addFixed(db);

      const [row] = await listStages(db, EVERY_ROW, made.key.periodId);

      expect(row).toMatchObject({ stage: 1, students: 80, status: "fixed" });
    });
  });

  it("marks the old groups of the penetapan and keeps showing who they held", async () => {
    await inTestDatabase(async (db) => {
      const made = await addFixed(db);

      const { groups } = await testDraftOf(db, made.key);

      const shown = groups.map((group) => [
        group.members.length,
        group.regroupedOn,
      ]);
      expect(shown.sort()).toEqual(
        [
          [20, DAY],
          [30, DAY],
          [30, null],
        ].sort(),
      );
    });
  });

  it("is refused without a reason or a number, a second time, and for a role that may not fix", async () => {
    await inTestDatabase(async (db) => {
      const made = await addGroups(db);
      await chooseTestGroups(db, made, [
        { groupId: made.first, lastMeeting: 0 },
      ]);
      await formTestRegrouping(db, made, made.regroupKey);
      const sent = await readyToFix(db, made);

      const noReason = { ...sent, reason: null };
      expect((await fixAssignment(db, made.head, noReason)).ok).toBe(false);
      const noNumber = { ...sent, decreeNumber: null };
      expect((await fixAssignment(db, made.head, noNumber)).ok).toBe(false);
      for (const role of ["upk_staff", "director", "mentor"] as const) {
        const other = await addTestActor(db, [role], `Uji ${role}`);
        expect((await fixAssignment(db, other, sent)).ok).toBe(false);
      }
      await fixFormedRegrouping(db, made, made.regroupKey, DAY);
      const again = await readyToFix(db, made);
      expect(await fixAssignment(db, made.head, again)).toEqual(ALREADY_FIXED);
    });
  });

  it("leaves out a chosen group that is not in force any more, and is refused when none is left", async () => {
    await inTestDatabase(async (db) => {
      const made = await addGroups(db);
      await chooseTestGroups(db, made, [
        { groupId: made.first, lastMeeting: 0 },
      ]);
      await formTestRegrouping(db, made, made.regroupKey);
      await db
        .update(mentorGroups)
        .set({ endedAt: new Date(), endedBy: made.head.id })
        .where(eq(mentorGroups.id, made.first));

      const sent = await readyToFix(db, made);

      expect(await fixAssignment(db, made.head, sent)).toEqual(
        NO_OLD_GROUP_LEFT,
      );
      const kept = await db
        .select()
        .from(cohortAssignmentOldGroups)
        .where(eq(cohortAssignmentOldGroups.groupId, made.first));
      expect(kept).toHaveLength(1);
    });
  });
});

describe("the names of the groups after a regrouping", () => {
  async function name(db: Database, groupId: string, given: string) {
    await db
      .update(mentorGroups)
      .set({ name: given })
      .where(eq(mentorGroups.id, groupId));
  }

  it("are not given twice when the old group is unticked after its name was taken", async () => {
    await inTestDatabase(async (db) => {
      const made = await addGroups(db);
      const both = [made.first, made.second].map((groupId) => ({
        groupId,
        lastMeeting: 0,
      }));
      await chooseTestGroups(db, made, both);
      await formTestRegrouping(db, made, made.regroupKey);
      const { groups } = await testDraftOf(db, made.regroupKey);
      await name(db, made.second, groups[0]?.name?.toUpperCase() ?? "");
      const version = await testVersionOf(db, made.regroupKey);
      await chooseTestGroups(db, made, both.slice(0, 1), version);

      const fixing = fixFormedRegrouping(db, made, made.regroupKey, DAY);

      await expect(fixing).rejects.toThrow("memakai nama yang sudah dipakai");
      expect((await testDraftOf(db, made.regroupKey)).status).toBe("draft");
    });
  });

  it("are kept for a Kelompok lama of another regrouping, which may come back", async () => {
    await inTestDatabase(async (db) => {
      const made = await addGroups(db);
      await name(db, made.first, "Melati");
      await fixTestRegrouping(db, made, DAY);
      const later = { ...made.regroupKey, round: 2 };
      const other = { ...made, regroupKey: later };
      const choices = [{ groupId: made.second, lastMeeting: 0 }];
      await chooseTestGroups(db, other, choices);

      expect(await readTakenNames(db, later, [])).toContain("Melati");
      const again = { ...made.regroupKey, periodId: crypto.randomUUID() };
      expect(await readTakenNames(db, again, [])).not.toContain("Melati");
    });
  });
});

describe("cancelAssignment of a regrouping", () => {
  it("puts each student back with the old group and mentor, and keeps the new groups as a draft", async () => {
    await inTestDatabase(async (db) => {
      const made = await addGroups(db);
      const before = await membersOf(db, made.first);
      await fixTestRegrouping(db, made, DAY);

      expect(await cancel(db, made)).toEqual(DONE);

      expect(await membersOf(db, made.first)).toEqual(before);
      expect(await groupOf(db, made.first)).toMatchObject({
        endedAt: null,
        endedBy: null,
      });
      expect(await pastOf(db, made.first)).toEqual([]);
      const draft = await testDraftOf(db, made.regroupKey);
      expect(draft.status).toBe("cancelled");
      const kept = draft.groups.map((group) => group.members.length).sort();
      expect(kept).toEqual([20, 30]);
      const formed = await newGroupsOf(db, draft.id);
      expect(formed.every((group) => group.endedAt !== null)).toBe(true);
    });
  });

  it("can be fixed again as it is", async () => {
    await inTestDatabase(async (db) => {
      const made = await addFixed(db);
      await cancel(db, made);

      const sent = await readyToFix(db, made);

      expect(await fixAssignment(db, made.head, sent)).toEqual(DONE);
      expect(await membersOf(db, made.first)).toEqual([]);
    });
  });

  it("does not bring back a student who was removed, changed Tahapan or was put in another group", async () => {
    await inTestDatabase(async (db) => {
      const made = await addGroups(db);
      const [removed, moved, placed, ...rest] = await membersOf(db, made.first);
      if (!removed || !moved || !placed) throw new Error("Members missing.");
      await fixTestRegrouping(db, made, DAY);
      await db
        .update(students)
        .set({ deletedAt: new Date(), deletedBy: made.head.id })
        .where(eq(students.id, removed));
      await placeTestMember(db, removed, null);
      await db.update(students).set({ stage: 2 }).where(eq(students.id, moved));
      await placeTestMember(db, moved, null);
      await placeTestMember(db, placed, made.second);

      expect(await cancel(db, made)).toEqual(DONE);

      expect(await membersOf(db, made.first)).toEqual(rest);
      expect(await membersOf(db, made.second)).toContain(placed);
      const past = await pastOf(db, made.first);
      expect(past.map((one) => one.studentId).sort()).toEqual([
        removed,
        moved,
        placed,
      ]);
      expect(past.every((one) => one.regroupedIn === null)).toBe(true);
    });
  });

  it("is refused before anything changes when an old mentor's account or Pengasuh role is gone", async () => {
    await inTestDatabase(async (db) => {
      const made = await addFixed(db);
      const [line] = await db
        .select()
        .from(mentorGroupMentors)
        .where(eq(mentorGroupMentors.groupId, made.first));
      if (!line) throw new Error("The old group has no mentor.");
      const isMentor = eq(accounts.id, line.mentorId);
      await db
        .update(accounts)
        .set({ deletedAt: new Date(), deletedBy: made.head.id })
        .where(isMentor);

      const gone = await cancel(db, made);

      expect(gone).toMatchObject({
        ok: false,
        error: expect.stringContaining("sudah dihapus"),
      });
      expect(await membersOf(db, made.first)).toEqual([]);
      expect((await testDraftOf(db, made.regroupKey)).status).toBe("fixed");
      await db
        .update(accounts)
        .set({ deletedAt: null, deletedBy: null })
        .where(isMentor);
      await db
        .delete(accountRoles)
        .where(inArray(accountRoles.accountId, [line.mentorId]));
      expect(await cancel(db, made)).toMatchObject({
        ok: false,
        error: expect.stringContaining("tidak lagi berperan Pengasuh"),
      });
    });
  });

  it("is refused while its groups were formed anew again, and so is Batalkan penetapan", async () => {
    await inTestDatabase(async (db) => {
      const made = await addFixed(db);
      const draft = await testDraftOf(db, made.regroupKey);
      const [formed] = await newGroupsOf(db, draft.id);
      if (!formed) throw new Error("No new group.");
      const later = { ...made.regroupKey, round: 2 };
      await chooseTestGroups(db, { ...made, regroupKey: later }, [
        { groupId: formed.id, lastMeeting: 3 },
      ]);
      await formTestRegrouping(db, made, later);
      await fixFormedRegrouping(db, made, later, "2041-11-20");

      expect(await cancel(db, made)).toMatchObject({
        ok: false,
        error: expect.stringContaining("Perombakan ke-2"),
      });
      expect(await cancel(db, made, made.key)).toMatchObject({
        ok: false,
        error: expect.stringContaining("Perombakan ke-"),
      });

      expect(await cancel(db, made, later)).toEqual(DONE);
      await untickAll(db, made, later);
      expect(await cancel(db, made)).toEqual(DONE);
      expect(await cancel(db, made, made.key)).toEqual(DONE);
    });
  });

  it.each(["draft", "submitted"] as const)(
    "is refused while a later one is %s, until staff untick its groups",
    async (status) => {
      await inTestDatabase(async (db) => {
        const made = await addFixed(db);
        const { id } = await testDraftOf(db, made.regroupKey);
        const [formed] = await newGroupsOf(db, id);
        const later = { ...made.regroupKey, round: 2 };
        // One of the groups the cancel ends, and one it does not touch.
        for (const groupId of [formed?.id ?? "", made.second]) {
          const isStarted = groupId === made.second;
          const version = isStarted ? await testVersionOf(db, later) : 0;
          const other = { ...made, regroupKey: later };
          const choices = [{ groupId, lastMeeting: 3 }];
          await chooseTestGroups(db, other, choices, version);
          await formTestRegrouping(db, made, later);
          await db
            .update(cohortAssignments)
            .set({ status })
            .where(eq(cohortAssignments.round, 2));

          expect(await cancel(db, made)).toMatchObject({
            ok: false,
            error: expect.stringContaining("Perombakan ke-2 belum ditetapkan"),
          });
        }
        await untickAll(db, made, later);

        expect(await cancel(db, made)).toEqual(DONE);

        const rounds = await readRegroupRounds(db, made.regroupKey);
        expect(unfinishedRound(rounds)?.round).toBe(1);
        expect(shownRounds(rounds)).toHaveLength(1);
        const { groups } = await testDraftOf(db, later);
        expect(groups.flatMap((group) => group.members)).toEqual([]);
      });
    },
  );

  it("tells Batalkan penetapan of a draft that ticks its groups, and only then", async () => {
    await inTestDatabase(async (db) => {
      const made = await addGroups(db);
      expect(await hasUnfinishedRegrouping(db, made.key)).toBe(false);
      const choices = [{ groupId: made.first, lastMeeting: 0 }];
      await chooseTestGroups(db, made, choices);
      expect(await hasUnfinishedRegrouping(db, made.key)).toBe(true);
      await untickAll(db, made, made.regroupKey);
      expect(await hasUnfinishedRegrouping(db, made.key)).toBe(false);
      const version = await testVersionOf(db, made.regroupKey);
      await chooseTestGroups(db, made, choices, version);
      await formTestRegrouping(db, made, made.regroupKey);
      await fixFormedRegrouping(db, made, made.regroupKey, DAY);
      expect(await hasUnfinishedRegrouping(db, made.key)).toBe(false);
    });
  });

  it("leaves one regrouping to go on with, and the one set aside for after it", async () => {
    await inTestDatabase(async (db) => {
      const made = await addFixed(db);
      const later = { ...made.regroupKey, round: 2 };
      const other = { ...made, regroupKey: later };
      const choices = [{ groupId: made.second, lastMeeting: 0 }];
      await chooseTestGroups(db, other, choices);
      await untickAll(db, made, later);
      await cancel(db, made);

      const version = await testVersionOf(db, later);
      const ticked = { ...later, version, choices };
      expect(await chooseOldGroups(db, made.actor, ticked)).toEqual(
        DRAFT_CHANGED,
      );
      expect(
        await replaceDraft(db, made.actor, { ...later, version }, async () => ({
          ok: true,
          value: [],
        })),
      ).toEqual(NO_REGROUPING);
      expect(
        await fillDraftMentors(db, made.actor, { ...later, version }),
      ).toEqual(NO_REGROUPING);

      const sent = await readyToFix(db, made);
      expect(await fixAssignment(db, made.head, sent)).toEqual(DONE);
      expect(await chooseOldGroups(db, made.actor, ticked)).toEqual(DONE);
    });
  });

  it("is refused for a role that may not fix", async () => {
    await inTestDatabase(async (db) => {
      const made = await addFixed(db);
      const version = await testVersionOf(db, made.regroupKey);
      for (const role of ["upk_staff", "director", "mentor"] as const) {
        const other = await addTestActor(db, [role], `Uji ${role}`);
        const sent = { ...made.regroupKey, version };
        expect((await cancelAssignment(db, other, sent)).ok).toBe(false);
      }
    });
  });
});
