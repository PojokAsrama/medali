// Sample Tahun akademik of this file: 2694 to 2694.
// Sample NIMs of this file: 9962010100 to 9962010199.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  accounts,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroups,
  students,
  studyPrograms,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readMentorsBehind } from "./mentors-behind";
import { addTestMeeting } from "./test-meetings";
import { cancelTestRegroup, fixTestRegroup } from "./test-regroupings";

const inTestDatabase = withTestDatabase();

/** A group with one member and its mentor, and another mentor without one. */
async function addRecords(db: Database) {
  const [program] = await db
    .insert(studyPrograms)
    .values({ name: "UJIBELUMISI", code: "UJIBELUMISI" })
    .returning();
  const [period] = await db
    .insert(academicPeriods)
    .values({
      startYear: 2694,
      term: "odd",
      startsOn: "2694-08-01",
      endsOn: "2695-01-31",
    })
    .returning();
  const [mentor, other] = await db
    .insert(accounts)
    .values([{ name: "Pengasuh Uji Belum" }, { name: "Pengasuh Uji Lain" }])
    .returning();
  if (!program || !period || !mentor || !other) {
    throw new Error("The records are missing.");
  }
  const place = {
    studyProgramId: program.id,
    entryPath: "regular",
    cohortYear: 2026,
  } as const;
  const [student] = await db
    .insert(students)
    .values({
      ...place,
      nim: "9962010101",
      name: "Anggota Uji Belum Isi",
      sex: "female",
    })
    .returning();
  const startsOn = "2694-08-01";
  const [group] = await db
    .insert(mentorGroups)
    .values({ ...place, stage: 1, number: 1, startsOn })
    .returning();
  if (!student || !group) throw new Error("The records are missing.");
  const groupId = group.id;
  await db
    .insert(mentorGroupMembers)
    .values({ groupId, studentId: student.id });
  await db
    .insert(mentorGroupMentors)
    .values({ groupId, mentorId: mentor.id, startsOn });
  return { periodId: period.id, mentor, other, student: student.id, groupId };
}

describe("readMentorsBehind", () => {
  it("names the mentor of an old group until its lists are complete or the regrouping is cancelled", async () => {
    await inTestDatabase(async (db) => {
      const { periodId, mentor, other, student, groupId } =
        await addRecords(db);
      const ids = [mentor.id, other.id];
      const behind = () => readMentorsBehind(db, ids, periodId);
      const fill = (number: number) =>
        addTestMeeting(
          db,
          { groupId, periodId, savedBy: mentor.id, number },
          { [student]: "present" },
        );

      expect(await behind()).toEqual([]);
      const id = await fixTestRegroup(db, {
        periodId,
        day: "2694-10-01",
        by: other.id,
        old: { [groupId]: 2 },
        formed: [],
      });
      await fill(1);
      expect(await behind()).toEqual([mentor.id]);
      await fill(2);
      expect(await behind()).toEqual([]);
      await cancelTestRegroup(db, id, other.id);
      expect(await behind()).toEqual([]);
    });
  });
});
