// Sample Tahun akademik of this file: 8111 to 8111.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { mentorGroups, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestReplacement } from "@/mentoring/test-replacements";
import { addDraftMember } from "./add-draft-member";
import type { AssignmentKey } from "./assignment-key";
import { chooseMentor } from "./choose-mentor";
import { NO_CLASS_TO_REGROUP } from "./class-groups";
import { readCompleteDraft } from "./complete-draft";
import { checkSentGroupFile } from "./group-file-check";
import { NAME_TAKEN } from "./group-name";
import { readMentorPool } from "./mentor-pool";
import { readPlaceableStudents } from "./placeable-students";
import { NO_REGROUPING } from "./refusals";
import { replaceDraft } from "./replace-draft";
import { markOf, readClassSplit, saveClassGroups } from "./save-class-groups";
import { readTakenNames } from "./taken-names";
import { testDraftOf } from "./test-drafts";
import { testLiveGroupsOf } from "./test-live-groups";
import { addTestMentor, addTestStudents } from "./test-records";
import {
  addTestGroupsInForce,
  chooseTestGroups,
  fixFormedRegrouping,
  formTestRegrouping,
  type TestRegrouping,
  testVersionOf,
} from "./test-regroup";
import { EVERY_ROW } from "./visible-assignments";

const inTestDatabase = withTestDatabase();

/** The large program studi has the NIMs 9995110000 on, the small from 9995110100. */
function addGroups(db: Database) {
  return addTestGroupsInForce(db, 8111, 9995110000, "UJIROMBAK2");
}

async function addStarted(db: Database): Promise<TestRegrouping> {
  const test = await addGroups(db);
  await chooseTestGroups(db, test, [
    { groupId: test.first, lastMeeting: 1 },
    { groupId: test.third, lastMeeting: 0 },
  ]);
  return test;
}

function addWaiting(db: Database, test: TestRegrouping) {
  return addTestStudents(db, test.small, 1, 9995110900, { stage: 1 });
}

describe("readPlaceableStudents of a regrouping", () => {
  it("needs the Aktif members of the chosen groups, and allows who waits too", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);
      const [waiting] = await addWaiting(db, test);
      const [away] = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.nim, "9995110100"));
      await db
        .update(students)
        .set({ status: "on_leave" })
        .where(eq(students.id, away?.id ?? ""));

      const found = await readPlaceableStudents(db, EVERY_ROW, test.regroupKey);

      expect(found.needed).toHaveLength(30 + 19);
      const allowed = found.allowed.map((student) => student.id);
      expect(allowed).toHaveLength(30 + 19 + 1);
      expect(allowed).toContain(waiting);
      expect(allowed).not.toContain(away?.id);
    });
  });
});

describe("the draft of a regrouping", () => {
  it("is refused groups before its old groups are chosen", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);
      const key = { ...test.regroupKey, version: 0 };

      const formed = await replaceDraft(db, test.actor, key, async () => ({
        ok: true,
        value: [],
      }));

      expect(formed).toEqual(NO_REGROUPING);
    });
  });

  it("logs its first groups as formed, and leaves the groups in force", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);

      await formTestRegrouping(db, test, test.regroupKey);
      await formTestRegrouping(db, test, test.regroupKey);

      const draft = await testDraftOf(db, test.regroupKey);
      expect(draft.log.map((line) => line.action)).toEqual([
        "groups_reformed",
        "groups_formed",
        "old_groups_chosen",
      ]);
      const live = await testLiveGroupsOf(db, 2041);
      const sizes = live.map((group) => group.studentIds.length).sort();
      expect(sizes).toEqual([20, 30, 30]);
      expect(live.every((group) => group.endedAt === null)).toBe(true);
    });
  });

  it("numbers its groups after those in force", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);

      await formTestRegrouping(db, test, test.regroupKey);

      const draft = await testDraftOf(db, test.regroupKey);
      const numbers = draft.groups.map((group) => [
        group.studyProgramId,
        group.number,
      ]);
      expect(numbers).toContainEqual([test.large, 3]);
      expect(numbers).toContainEqual([test.small, 2]);
    });
  });

  it("is held back by a member left out, and not by a student who waits", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);
      await formTestRegrouping(db, test, test.regroupKey);
      await addWaiting(db, test);
      const draft = await testDraftOf(db, test.regroupKey);
      for (const group of draft.groups) {
        const chosen = await chooseMentor(db, test.actor, {
          ...test.regroupKey,
          version: await testVersionOf(db, test.regroupKey),
          groupId: group.id,
          // A mentor who holds a group already may be chosen.
          mentorId: await mentorOf(db, test),
        });
        expect(chosen.ok).toBe(true);
      }

      const whole = await readCompleteDraft(db, test.regroupKey);
      await chooseTestGroups(
        db,
        test,
        [test.first, test.second, test.third].map((groupId) => ({
          groupId,
          lastMeeting: 1,
        })),
        await testVersionOf(db, test.regroupKey),
      );
      const partial = await readCompleteDraft(db, test.regroupKey);

      expect(whole.ok).toBe(true);
      expect(!partial.ok && partial.error).toContain("30 mahasiswa");
    });
  });

  it("loses the members of a group that is no longer chosen, and no one else", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);
      await formTestRegrouping(db, test, test.regroupKey);
      const [waiting = ""] = await addWaiting(db, test);
      const draft = await testDraftOf(db, test.regroupKey);
      const added = await addDraftMember(db, test.actor, {
        ...test.regroupKey,
        version: draft.version,
        studentId: waiting,
        toGroupId: draft.groups[0]?.id ?? "",
      });
      expect(added.ok).toBe(true);

      await chooseTestGroups(
        db,
        test,
        [{ groupId: test.third, lastMeeting: 0 }],
        draft.version + 1,
      );

      const after = await testDraftOf(db, test.regroupKey);
      const members = after.groups.flatMap((group) => group.members);
      expect(members).toHaveLength(20 + 1);
      expect(members.some((member) => member.id === waiting)).toBe(true);
    });
  });

  it("takes no student of a group that is not chosen", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);
      await formTestRegrouping(db, test, test.regroupKey);
      const draft = await testDraftOf(db, test.regroupKey);
      const other = (await testLiveGroupsOf(db, 2041)).find(
        (group) => group.id === test.second,
      );

      const added = await addDraftMember(db, test.actor, {
        ...test.regroupKey,
        version: draft.version,
        studentId: other?.studentIds[0] ?? "",
        toGroupId: draft.groups[0]?.id ?? "",
      });

      expect(added.ok).toBe(false);
    });
  });
});

describe("the names of the groups of a regrouping", () => {
  it("may be those of the groups formed anew, not those of a group that goes on", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);
      await name(db, test.first, "Lama Satu");
      await name(db, test.second, "Tetap Dua");

      const regrouping = await readTakenNames(db, test.regroupKey, []);
      const penetapan = await readTakenNames(db, test.key, []);

      expect(regrouping).toContain("Tetap Dua");
      expect(regrouping).not.toContain("Lama Satu");
      expect(penetapan).toContain("Lama Satu");
    });
  });
});

describe("a mentor a waiting replacement keeps for a group", () => {
  it("may be chosen while that group is formed anew, and the regrouping then fixed", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);
      const promise = async (groupId: string, name: string) => {
        const newMentorId = await addTestMentor(db, { name });
        const oldMentorId = test.head.id;
        await addTestReplacement(db, { groupId, oldMentorId, newMentorId });
        return newMentorId;
      };
      const ofTicked = await promise(test.first, "Uji Janji Dirombak");
      const ofOther = await promise(test.second, "Uji Janji Lain");
      await formTestRegrouping(db, test, test.regroupKey);
      const choose = async (mentorId: string) => {
        const draft = await testDraftOf(db, test.regroupKey);
        const groupId = draft.groups[0]?.id ?? "";
        const input = { ...test.regroupKey, version: draft.version };
        return chooseMentor(db, test.actor, { ...input, groupId, mentorId });
      };
      const offered = async (key: AssignmentKey) =>
        (await readMentorPool(db, key)).map((mentor) => mentor.id);

      expect(await offered(test.regroupKey)).toContain(ofTicked);
      expect(await offered(test.regroupKey)).not.toContain(ofOther);
      expect(await offered(test.key)).not.toContain(ofTicked);
      expect((await choose(ofOther)).ok).toBe(false);
      expect((await choose(ofTicked)).ok).toBe(true);
      await fixFormedRegrouping(db, test, test.regroupKey, "2041-10-20");
      const fixed = await testDraftOf(db, test.regroupKey);
      expect(fixed.groups.map((group) => group.mentor?.id)).toContain(ofTicked);
    });
  });
});

describe("forming the groups of a regrouping", () => {
  it("by class takes the members of the chosen groups only", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);
      await addWaiting(db, test);
      const none = await readClassSplit(db, test.actor, test.regroupKey);
      await db.update(students).set({ className: "UJI 2-01" });

      const split = await readClassSplit(db, test.actor, test.regroupKey);
      const saved = await saveClassGroups(
        db,
        test.actor,
        { ...test.regroupKey, version: 1 },
        split.ok ? markOf(split.value) : "",
      );

      expect(none).toEqual({ ok: false, error: NO_CLASS_TO_REGROUP });
      expect(saved).toEqual({ ok: true, value: 2 });
      const draft = await testDraftOf(db, test.regroupKey);
      const sizes = draft.groups.map((group) => group.members.length).sort();
      expect(sizes).toEqual([20, 30]);
    });
  });

  it("by file may name a member of a chosen group and a student who waits", async () => {
    await inTestDatabase(async (db) => {
      const test = await addStarted(db);
      await addWaiting(db, test);
      await name(db, test.second, "Tetap Dua");
      const lines = [
        "9995110100,Baru A",
        "9995110900,Baru A",
        "9995110059,Baru B",
        "9995110000,Tetap Dua",
      ];

      const checked = await checkSentGroupFile(db, test.regroupKey, {
        name: "kelompok.csv",
        bytes: new TextEncoder().encode(lines.join("\n")),
      });

      expect(checked.ok && checked.value.groups[0]?.studentIds).toHaveLength(2);
      expect(checked.ok && checked.value.notInFile).toBe(49);
      const reasons = checked.ok ? checked.value.skipped : [];
      expect(reasons.map((row) => row.row)).toEqual([3, 4]);
      expect(reasons[1]?.reason).toBe(NAME_TAKEN);
    });
  });
});

async function name(db: Database, groupId: string, given: string) {
  await db
    .update(mentorGroups)
    .set({ name: given })
    .where(eq(mentorGroups.id, groupId));
}

async function mentorOf(db: Database, test: TestRegrouping): Promise<string> {
  const live = await testLiveGroupsOf(db, 2041);
  const group = live.find((one) => one.id === test.second);
  return group?.mentors[0]?.mentorId ?? "";
}
