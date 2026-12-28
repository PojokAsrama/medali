// Sample Tahun akademik of this file: 7910 to 7911.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { addTestPeriod } from "@/features/mentoring/test-meetings";
import { addTestMeeting } from "@/mentoring/test-meetings";
import { readMeetingsHeld, shownMeetingRecap } from "./meeting-recap";
import { addTestGroup, addTestMentor, addTestProgram } from "./test-records";

const inTestDatabase = withTestDatabase();

/** A group with two meetings held in the period of 7910, and one with none. */
async function addRecords(db: Database) {
  const period = await addTestPeriod(db, 7910);
  const programId = await addTestProgram(db, "UJIREKAP");
  const groupId = await addTestGroup(db, programId);
  const emptyGroupId = await addTestGroup(db, programId, { number: 2 });
  const savedBy = await addTestMentor(db, { name: "Pengasuh Uji Rekap" });
  const meeting = { groupId, periodId: period.id, savedBy };
  await addTestMeeting(db, { ...meeting, number: 1 });
  await addTestMeeting(db, { ...meeting, number: 3 });
  return { period, groupId, emptyGroupId };
}

describe("readMeetingsHeld", () => {
  it("counts the meetings of each group in the running period", async () => {
    await inTestDatabase(async (db) => {
      const { period, groupId, emptyGroupId } = await addRecords(db);

      const ids = [groupId, emptyGroupId];
      const held = await readMeetingsHeld(db, ids, period.day);

      expect(shownMeetingRecap(held, groupId)).toBe("2/4");
      expect(shownMeetingRecap(held, emptyGroupId)).toBe("0/4");
    });
  });

  it("starts again from 0 when a new period begins", async () => {
    await inTestDatabase(async (db) => {
      const { groupId } = await addRecords(db);
      const next = await addTestPeriod(db, 7911);

      const held = await readMeetingsHeld(db, [groupId], next.day);

      expect(shownMeetingRecap(held, groupId)).toBe("0/4");
    });
  });

  it("gives a dash while no period runs", async () => {
    await inTestDatabase(async (db) => {
      const { groupId } = await addRecords(db);

      const held = await readMeetingsHeld(db, [groupId], "1990-01-01");

      expect(held).toBeNull();
      expect(shownMeetingRecap(held, groupId)).toBe("-");
    });
  });
});
