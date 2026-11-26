// Sample Tahun akademik of this file: 7494 to 7494.
// Sample NIMs of this file: 9990050000 to 9990050099.
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { academicPeriods, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { countCommanderParticipants } from "./resident-counts";
import { EVERYONE } from "./test-records";

const inTestDatabase = withTestDatabase();

/* Angkatan 7494 is in semester 1 in this period, so it lives in the dorm. */
const ODD_7494 = {
  startYear: 7494,
  term: "odd",
  startsOn: "7494-08-01",
  endsOn: "7495-01-31",
} as const;
const DAY = "7494-10-12";

describe("countCommanderParticipants", () => {
  it("counts only the Muslim residents of Dana Rakca and Cipta Bakti, among the students the account may see", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values(ODD_7494);
      const own = await addTestProgram(db, "Prodi Uji Hitung Muslim");
      const other = await addTestProgram(db, "Prodi Uji Hitung Lain");
      const student = (
        program: number,
        nim: string,
        more: Partial<typeof students.$inferInsert> = {},
      ) =>
        addTestStudent(db, program, {
          nim,
          name: `Penghuni Uji ${nim}`,
          cohortYear: 7494,
          religion: "islam",
          ...more,
        });
      // Cipta Bakti and Dana Rakca, Muslim: they count.
      await student(own, "9990050001");
      await student(own, "9990050002", { sex: "male" });
      await student(other, "9990050003");
      // Not Muslim, or not in the dorm: they do not.
      await student(own, "9990050004", { religion: "protestant" });
      await student(own, "9990050005", { religion: null });
      await student(own, "9990050006", { cohortYear: 7492 });
      // Internasional of a later semester lives in Wismantara.
      await student(own, "9990050007", {
        cohortYear: 7492,
        isInternational: true,
      });

      const everyone = await countCommanderParticipants(db, EVERYONE, DAY);
      const ownProgram = await countCommanderParticipants(
        db,
        and(EVERYONE, eq(students.studyProgramId, own)) ?? EVERYONE,
        DAY,
      );

      expect(everyone).toBe(3);
      expect(ownProgram).toBe(2);
    });
  });
});
