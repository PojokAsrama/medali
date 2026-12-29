// Sample Tahun akademik of this file: 8112 to 8112.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { mentoringMeetings } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestReplacement } from "@/mentoring/test-replacements";
import { chosenGroups, readGroupsToRegroup } from "./old-groups";
import { readRegroupSummary } from "./read-regroup-summary";
import { testDraftOf } from "./test-drafts";
import { addTestMentor } from "./test-records";
import {
  addTestGroupsInForce,
  chooseTestGroups,
  formTestRegrouping,
  type TestRegrouping,
} from "./test-regroup";
import { EVERY_ROW } from "./visible-assignments";

const inTestDatabase = withTestDatabase();

async function summaryOf(db: Database, { regroupKey }: TestRegrouping) {
  const groups = await readGroupsToRegroup(db, EVERY_ROW, regroupKey);
  const draft = await testDraftOf(db, regroupKey);
  const { periodId } = regroupKey;
  return readRegroupSummary(db, periodId, chosenGroups(groups), draft.groups);
}

describe("readRegroupSummary", () => {
  it("names the moves, the lists still missing and the replacements that end", async () => {
    await inTestDatabase(async (db) => {
      const test = await addTestGroupsInForce(
        db,
        8112,
        9995120000,
        "UJIROMBAK3",
      );
      await chooseTestGroups(db, test, [
        { groupId: test.first, lastMeeting: 2 },
        { groupId: test.third, lastMeeting: 0 },
      ]);
      await db.insert(mentoringMeetings).values({
        groupId: test.first,
        periodId: test.regroupKey.periodId,
        number: 1,
        heldOn: "8112-09-02",
        topic: "Uji",
        savedBy: test.head.id,
        savedAt: new Date(),
      });
      const newMentorId = await addTestMentor(db, { name: "Pengganti Uji" });
      await addTestReplacement(db, {
        groupId: test.third,
        oldMentorId: test.head.id,
        newMentorId,
        startsOn: "8112-12-01",
      });

      const before = await summaryOf(db, test);
      await formTestRegrouping(db, test, test.regroupKey);
      const after = await summaryOf(db, test);

      expect(before.withoutGroup).toBe(50);
      expect(after.withoutGroup).toBe(0);
      expect(after.moves.map((move) => move.students).sort()).toEqual([20, 30]);
      expect(after.missing.map((one) => [one.groupId, one.meetings])).toEqual([
        [test.first, [2]],
      ]);
      expect(after.replacements.map((one) => one.newMentor)).toEqual([
        "Pengganti Uji",
      ]);
    });
  });
});
