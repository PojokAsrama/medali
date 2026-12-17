// Sample NIMs of this file: 9966610000 to 9966610099.
import { eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  mentorGroupMemberChanges,
  mentorGroupMembers,
  mentorGroupPastMembers,
  mentorGroups,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { leaveGroupsOfOtherStage } from "./leave-other-stage-groups";
import {
  addTestGroupToReplace,
  addTestReplacement,
  testReplacementsOf,
} from "./test-replacements";

const inTestDatabase = withTestDatabase();

let nextNim = 0;

/** Students of the program of the group, in Tahapan 1 unless told. */
async function addMembers(
  db: Database,
  groupId: string,
  stages: number[],
): Promise<string[]> {
  const [group] = await db
    .select({ programId: mentorGroups.studyProgramId })
    .from(mentorGroups)
    .where(eq(mentorGroups.id, groupId));
  if (!group) throw new Error("The group was not found.");
  const added = await db
    .insert(students)
    .values(
      stages.map((stage) => ({
        nim: `99666100${String(nextNim++ % 100).padStart(2, "0")}`,
        name: "Pindah Tahap Uji",
        studyProgramId: group.programId,
        entryPath: "regular" as const,
        sex: "male" as const,
        cohortYear: 2026,
        semester: stage * 2 - 1,
        stage,
      })),
    )
    .returning({ id: students.id });
  const ids = added.map((one) => one.id);
  await db
    .insert(mentorGroupMembers)
    .values(ids.map((studentId) => ({ groupId, studentId })));
  return ids;
}

async function membersOf(db: Database, groupId: string) {
  const rows = await db
    .select({ id: mentorGroupMembers.studentId })
    .from(mentorGroupMembers)
    .where(eq(mentorGroupMembers.groupId, groupId));
  return rows.map((row) => row.id);
}

async function pastMembersOf(db: Database, groupId: string) {
  const rows = await db
    .select({ id: mentorGroupPastMembers.studentId })
    .from(mentorGroupPastMembers)
    .where(eq(mentorGroupPastMembers.groupId, groupId));
  return rows.map((row) => row.id);
}

async function endOf(db: Database, groupId: string) {
  const [group] = await db
    .select({ at: mentorGroups.endedAt, by: mentorGroups.endedBy })
    .from(mentorGroups)
    .where(eq(mentorGroups.id, groupId));
  return group;
}

function changesOf(db: Database, ids: string[]) {
  return db
    .select({
      studentId: mentorGroupMemberChanges.studentId,
      groupBefore: mentorGroupMemberChanges.groupBefore,
      groupAfter: mentorGroupMemberChanges.groupAfter,
      changedBy: mentorGroupMemberChanges.changedBy,
    })
    .from(mentorGroupMemberChanges)
    .where(inArray(mentorGroupMemberChanges.studentId, ids));
}

describe("leaveGroupsOfOtherStage", () => {
  it("takes a student of another Tahapan out of their group, keeps them as a past member and logs it, and the group stays", async () => {
    await inTestDatabase(async (db) => {
      const held = await addTestGroupToReplace(db, "UJIPINDAHTAHAP");
      const [moved, stays] = await addMembers(db, held.groupId, [2, 1]);
      if (!moved || !stays) throw new Error("The members were not added.");

      await leaveGroupsOfOtherStage(db, [moved, stays], held.oldMentorId);

      expect(await membersOf(db, held.groupId)).toEqual([stays]);
      expect(await pastMembersOf(db, held.groupId)).toEqual([moved]);
      expect(await changesOf(db, [moved, stays])).toEqual([
        {
          studentId: moved,
          groupBefore: held.groupId,
          groupAfter: null,
          changedBy: held.oldMentorId,
        },
      ]);
      expect(await endOf(db, held.groupId)).toEqual({ at: null, by: null });
    });
  });

  it("leaves a student of the Tahapan of their group where they are", async () => {
    await inTestDatabase(async (db) => {
      const held = await addTestGroupToReplace(db, "UJITETAPTAHAP");
      const ids = await addMembers(db, held.groupId, [1, 1]);

      await leaveGroupsOfOtherStage(db, ids, held.oldMentorId);

      expect((await membersOf(db, held.groupId)).sort()).toEqual(ids.sort());
      expect(await pastMembersOf(db, held.groupId)).toEqual([]);
      expect(await changesOf(db, ids)).toEqual([]);
    });
  });

  it("ends a group its last member leaves, and cancels the replacement of its mentor that waits", async () => {
    await inTestDatabase(async (db) => {
      const held = await addTestGroupToReplace(db, "UJIAKHIRTAHAP");
      const ids = await addMembers(db, held.groupId, [2, 3]);
      await addTestReplacement(db, held);

      await leaveGroupsOfOtherStage(db, ids, held.oldMentorId);

      expect(await membersOf(db, held.groupId)).toEqual([]);
      expect(await endOf(db, held.groupId)).toEqual({
        at: expect.any(Date),
        by: held.oldMentorId,
      });
      const [replacement] = await testReplacementsOf(db, held.groupId);
      expect(replacement).toMatchObject({
        cancelledAt: expect.any(Date),
        cancelledBy: held.oldMentorId,
      });
    });
  });

  it("moves the students as the work of nobody when the app does it itself", async () => {
    await inTestDatabase(async (db) => {
      const held = await addTestGroupToReplace(db, "UJISENDIRITAHAP");
      const ids = await addMembers(db, held.groupId, [2]);
      await addTestReplacement(db, held);

      await leaveGroupsOfOtherStage(db, ids, null);

      expect(await changesOf(db, ids)).toEqual([
        {
          studentId: ids[0],
          groupBefore: held.groupId,
          groupAfter: null,
          changedBy: null,
        },
      ]);
      expect(await endOf(db, held.groupId)).toEqual({
        at: expect.any(Date),
        by: null,
      });
      const [replacement] = await testReplacementsOf(db, held.groupId);
      expect(replacement).toMatchObject({
        cancelledAt: expect.any(Date),
        cancelledBy: null,
      });
    });
  });

  it("keeps a student who was in the group before as one past member", async () => {
    await inTestDatabase(async (db) => {
      const held = await addTestGroupToReplace(db, "UJIULANGTAHAP");
      const [moved] = await addMembers(db, held.groupId, [2]);
      if (!moved) throw new Error("The member was not added.");
      await db
        .insert(mentorGroupPastMembers)
        .values({ groupId: held.groupId, studentId: moved });

      await leaveGroupsOfOtherStage(db, [moved], held.oldMentorId);

      expect(await pastMembersOf(db, held.groupId)).toEqual([moved]);
    });
  });
});
