// Sample Tahun akademik of this file: those of the app's sample data.
import { eq, isNotNull } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import { readMentorsBehind } from "@/mentoring/mentors-behind";
import { SAMPLE_REGROUPING } from "./sample-regrouping";
import {
  accounts,
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroups,
  mentoringMeetings,
} from "./schema";
import { fillWithSampleData } from "./seed";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

// Loading the whole sample set takes seconds when every check runs at
// once, and it waits behind other checks that write the same tables.
describe("the sample perombakan", { timeout: 20_000 }, () => {
  it("is fixed, with an old group that still has one list to fill in and a new group with a mentor", async () => {
    await inTestDatabase(async (db) => {
      await fillWithSampleData(db);

      const made = await db.select().from(cohortAssignments);
      expect(made).toMatchObject([
        { round: 1, status: "fixed", reason: SAMPLE_REGROUPING.reason },
      ]);
      const [old] = await db.select().from(cohortAssignmentOldGroups);
      if (!old) throw new Error("The old group is missing.");
      expect(old.lastMeeting).toBe(SAMPLE_REGROUPING.lastMeeting);
      const lists = await db
        .select({ number: mentoringMeetings.number })
        .from(mentoringMeetings)
        .where(eq(mentoringMeetings.groupId, old.groupId));
      expect(lists.map((one) => one.number).sort()).toEqual([1, 2]);

      const formed = await db
        .select({ mentor: accounts.name })
        .from(mentorGroups)
        .innerJoin(
          mentorGroupMentors,
          eq(mentorGroupMentors.groupId, mentorGroups.id),
        )
        .innerJoin(accounts, eq(accounts.id, mentorGroupMentors.mentorId))
        .innerJoin(
          mentorGroupMembers,
          eq(mentorGroupMembers.groupId, mentorGroups.id),
        )
        .where(isNotNull(mentorGroups.formedIn));
      expect(formed.length).toBeGreaterThan(0);
      for (const group of formed) {
        expect(group.mentor).toBe(SAMPLE_REGROUPING.newMentor);
      }

      const period = await readRunningPeriod(db);
      const all = await db.select({ id: accounts.id }).from(accounts);
      const ids = all.map((account) => account.id);
      const behind = await readMentorsBehind(db, ids, period?.id ?? "");
      expect(behind).toHaveLength(1);
    });
  });
});
