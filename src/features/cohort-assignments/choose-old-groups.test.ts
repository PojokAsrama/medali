// Sample Tahun akademik of this file: 8110 to 8110.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { mentorGroups, mentoringMeetings } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  chooseOldGroups,
  GROUP_NOT_IN_FORCE,
  MEETING_ALREADY_SAVED,
} from "./choose-old-groups";
import { chosenGroups, readGroupsToRegroup } from "./old-groups";
import { ALREADY_FIXED, DRAFT_CHANGED, NOT_ALLOWED } from "./refusals";
import { readRegroupRounds } from "./regroup-rounds";
import { readAssignment } from "./stored-assignment";
import { addTestActor, onlyProgram } from "./test-records";
import {
  addTestGroupsInForce,
  chooseTestGroups,
  type TestRegrouping,
} from "./test-regroup";
import { EVERY_ROW } from "./visible-assignments";

const inTestDatabase = withTestDatabase();

/** The groups of the large program studi have the NIMs 9995100000 on. */
function addGroups(db: Database) {
  return addTestGroupsInForce(db, 8110, 9995100000, "UJIROMBAK1");
}

async function chosenOf(db: Database, { regroupKey }: TestRegrouping) {
  const groups = await readGroupsToRegroup(db, EVERY_ROW, regroupKey);
  return chosenGroups(groups).map(({ id, lastMeeting }) => [id, lastMeeting]);
}

async function saveMeeting(
  db: Database,
  { regroupKey, head }: TestRegrouping,
  groupId: string,
  number: number,
) {
  await db.insert(mentoringMeetings).values({
    groupId,
    periodId: regroupKey.periodId,
    number,
    heldOn: "8110-09-02",
    topic: "Uji",
    savedBy: head.id,
    savedAt: new Date(),
  });
}

describe("chooseOldGroups", () => {
  it("starts a regrouping with the ticked groups, and leaves the groups in force", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);

      await chooseTestGroups(db, test, [
        { groupId: test.first, lastMeeting: 1 },
      ]);

      expect(await chosenOf(db, test)).toEqual([[test.first, 1]]);
      expect(await readRegroupRounds(db, test.regroupKey)).toEqual([
        { round: 1, status: "draft", isSetAside: false },
      ]);
      const [group] = await db
        .select()
        .from(mentorGroups)
        .where(eq(mentorGroups.id, test.first));
      expect(group?.endedAt).toBeNull();
      const stored = await readAssignment(db, EVERY_ROW, test.regroupKey);
      expect(stored?.log.map((line) => line.action)).toEqual([
        "old_groups_chosen",
      ]);
    });
  });

  it("puts a later choice in the place of the one before", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);
      await chooseTestGroups(db, test, [
        { groupId: test.first, lastMeeting: 1 },
      ]);

      await chooseTestGroups(
        db,
        test,
        [{ groupId: test.third, lastMeeting: 2 }],
        1,
      );

      expect(await chosenOf(db, test)).toEqual([[test.third, 2]]);
    });
  });

  it("offers the last meeting that is saved, and refuses one before it", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);
      await saveMeeting(db, test, test.first, 2);

      const groups = await readGroupsToRegroup(db, EVERY_ROW, test.regroupKey);
      const input = { ...test.regroupKey, version: 0 };
      const low = await chooseOldGroups(db, test.actor, {
        ...input,
        choices: [{ groupId: test.first, lastMeeting: 1 }],
      });

      const saved = groups.map((group) => [group.id, group.savedMeeting]);
      expect(saved).toContainEqual([test.first, 2]);
      expect(saved).toContainEqual([test.second, 0]);
      expect(low).toEqual(MEETING_ALREADY_SAVED);
    });
  });

  it("counts a list the mentor saves after the choice", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);
      await chooseTestGroups(db, test, [
        { groupId: test.first, lastMeeting: 1 },
      ]);

      await saveMeeting(db, test, test.first, 3);

      expect(await chosenOf(db, test)).toEqual([[test.first, 3]]);
    });
  });

  it("refuses a group that is not in force in the Tahapan", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);

      const refused = await chooseOldGroups(db, test.actor, {
        ...test.regroupKey,
        version: 0,
        choices: [{ groupId: test.head.id, lastMeeting: 1 }],
      });

      expect(refused).toEqual(GROUP_NOT_IN_FORCE);
    });
  });

  it("is saved by Pegawai UPK and Kepala Unit, and refused for every other role tried", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);
      const input = {
        ...test.regroupKey,
        version: 0,
        choices: [{ groupId: test.first, lastMeeting: 0 }],
      };

      for (const role of ["mentor", "director", "head_of_program"] as const) {
        const actor = await addTestActor(db, [role]);
        expect(await chooseOldGroups(db, actor, input)).toEqual(NOT_ALLOWED);
      }
      expect((await chooseOldGroups(db, test.head, input)).ok).toBe(true);
    });
  });

  it("refuses a second regrouping while one is not fixed, and an older draft", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);
      const choices = [{ groupId: test.first, lastMeeting: 0 }];
      await chooseTestGroups(db, test, choices);
      const { regroupKey: key, actor } = test;

      const again = { ...key, version: 0, choices };
      const next = { ...key, round: 2, version: 0, choices };
      const older = { ...key, version: 7, choices };

      for (const input of [again, next, older]) {
        expect(await chooseOldGroups(db, actor, input)).toEqual(DRAFT_CHANGED);
      }
    });
  });

  it("refuses to choose the groups of the penetapan that is fixed", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);

      const refused = await chooseOldGroups(db, test.actor, {
        ...test.key,
        version: 3,
        choices: [{ groupId: test.first, lastMeeting: 0 }],
      });

      expect(refused).toEqual(ALREADY_FIXED);
    });
  });
});

describe("readGroupsToRegroup", () => {
  it("gives an account held to a program studi the groups of it only", async () => {
    await inTestDatabase(async (db) => {
      const test = await addGroups(db);

      const groups = await readGroupsToRegroup(
        db,
        onlyProgram(test.small),
        test.regroupKey,
      );

      expect(groups.map((group) => group.id)).toEqual([test.third]);
      expect(groups[0]?.members).toBe(20);
      expect(groups[0]?.mentor).not.toBeNull();
    });
  });
});
