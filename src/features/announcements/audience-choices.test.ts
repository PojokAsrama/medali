import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readAudienceChoices } from "./audience-choices";
import { fullDayRefusal } from "./poster-room";
import {
  addActor,
  addProgram,
  addStudent,
  insertPoster,
  KEPT,
} from "./test-posters";

const inTestDatabase = withTestDatabase();

describe("a removed student", () => {
  it("gives no angkatan to pick, and takes no room of a day", async () => {
    await inTestDatabase(async (db) => {
      const staff = await addActor(db, ["upk_staff"]);
      const program = await addProgram(db, "Uji Pajak");
      await addStudent(db, 2911, program);
      const removed = await addStudent(db, 2912, program);
      for (let at = 0; at < 5; at++) {
        await insertPoster(db, staff.id, { cohortYears: [2912] });
      }
      expect((await readAudienceChoices(db)).cohortYears).toEqual([2912, 2911]);
      expect(await fullDayRefusal(db, KEPT, null)).not.toBeNull();

      await db
        .update(students)
        .set({ deletedAt: new Date() })
        .where(eq(students.id, removed.studentId));

      expect((await readAudienceChoices(db)).cohortYears).toEqual([2911]);
      expect(await fullDayRefusal(db, KEPT, null)).toBeNull();
    });
  });
});
