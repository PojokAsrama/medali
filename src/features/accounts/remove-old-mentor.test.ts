// Sample Tahun akademik of this file: 2693 to 2693.
import { describe, expect, it } from "vitest";
import { academicPeriods, mentorGroupMentors, mentorGroups } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { fixTestRegroup } from "@/mentoring/test-regroupings";
import { removeAccount } from "./manage-accounts";
import { addTestProgram, addTestStaffAccount } from "./test-records";

const inTestDatabase = withTestDatabase();

describe("removeAccount of the mentor of a Kelompok lama", () => {
  it("is refused while the group is in force, and allowed once it is formed anew", async () => {
    await inTestDatabase(async (db) => {
      const head = await addTestStaffAccount(db, "Kepala Uji", [
        "head_of_unit",
      ]);
      const mentor = await addTestStaffAccount(db, "Lama Uji", ["mentor"]);
      const studyProgramId = await addTestProgram(db, "Prodi Uji Hapus Lama");
      const [period] = await db
        .insert(academicPeriods)
        .values({
          startYear: 2693,
          term: "odd",
          startsOn: "2693-08-01",
          endsOn: "2694-01-31",
        })
        .returning({ id: academicPeriods.id });
      const [group] = await db
        .insert(mentorGroups)
        .values({
          stage: 1,
          studyProgramId,
          cohortYear: 2693,
          entryPath: "regular",
          number: 1,
          startsOn: "2693-09-01",
        })
        .returning({ id: mentorGroups.id });
      if (!period || !group) throw new Error("The records were not added.");
      await db.insert(mentorGroupMentors).values({
        groupId: group.id,
        mentorId: mentor,
        startsOn: "2693-09-01",
      });
      expect((await removeAccount(db, mentor, head)).ok).toBe(false);

      await fixTestRegroup(db, {
        periodId: period.id,
        day: "2693-10-01",
        by: head,
        old: { [group.id]: 1 },
        formed: [],
      });

      expect(await removeAccount(db, mentor, head)).toEqual({
        ok: true,
        value: null,
      });
    });
  });
});
