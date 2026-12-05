// Sample NIMs of this file: 9937981300 to 9937981399.
import { describe, expect, it } from "vitest";
import type { Database } from "./connect";
import {
  accounts,
  dormLeaveRecommendations,
  dormLeaves,
  students,
  studyPrograms,
} from "./schema";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

async function addRecords(db: Database) {
  const [account] = await db
    .insert(accounts)
    .values({ name: "Akun Uji Tabel Rekomendasi" })
    .returning();
  const [program] = await db
    .insert(studyPrograms)
    .values({ name: "Prodi Uji Rekomendasi", code: "UJIREKOMEN" })
    .returning();
  if (!account || !program) throw new Error("The records were not added.");
  const [student] = await db
    .insert(students)
    .values({
      nim: "9937981301",
      name: "Penghuni Uji Tabel Rekomendasi",
      studyProgramId: program.id,
      entryPath: "regular",
      sex: "female",
      cohortYear: 2026,
    })
    .returning();
  if (!student) throw new Error("The student was not added.");
  const leaveId = crypto.randomUUID();
  await db.insert(dormLeaves).values({
    id: leaveId,
    studentId: student.id,
    kind: "special",
    specialReason: "sick",
    startsAt: new Date("2026-10-20T02:00:00Z"),
    endsAt: new Date("2026-10-21T08:00:00Z"),
    purpose: "Berobat ke dokter",
    destination: "Rumah sakit",
    contact: "0812",
    sentAt: new Date("2026-10-19T02:00:00Z"),
  });
  return { accountId: account.id, leaveId };
}

const AT = new Date("2026-10-19T03:00:00Z");

describe("dorm_leave_recommendations", () => {
  it("keeps one recommendation of each reviewer on a request, with who, when and the note", async () => {
    await inTestDatabase(async (db) => {
      const { accountId, leaveId } = await addRecords(db);
      const of = { leaveId, recommendedBy: accountId, recommendedAt: AT };

      await db.insert(dormLeaveRecommendations).values([
        { ...of, reviewer: "health", note: "Surat dokter sesuai." },
        { ...of, reviewer: "compliance" },
      ]);

      const kept = await db.select().from(dormLeaveRecommendations);
      expect(kept).toHaveLength(2);
      expect(kept).toContainEqual({
        ...of,
        reviewer: "health",
        note: "Surat dokter sesuai.",
      });
      expect(kept).toContainEqual({ ...of, reviewer: "compliance", note: "" });
    });
  });

  it("refuses a second recommendation of the same reviewer on a request", async () => {
    await inTestDatabase(async (db) => {
      const { accountId, leaveId } = await addRecords(db);
      const row = {
        leaveId,
        reviewer: "compliance" as const,
        recommendedBy: accountId,
        recommendedAt: AT,
      };
      await db.insert(dormLeaveRecommendations).values(row);

      await expect(
        db.insert(dormLeaveRecommendations).values(row),
      ).rejects.toThrow();
    });
  });

  it("refuses a note longer than 500 letters", async () => {
    await inTestDatabase(async (db) => {
      const { accountId, leaveId } = await addRecords(db);

      await expect(
        db.insert(dormLeaveRecommendations).values({
          leaveId,
          reviewer: "compliance",
          recommendedBy: accountId,
          recommendedAt: AT,
          note: "a".repeat(501),
        }),
      ).rejects.toThrow();
    });
  });
});
