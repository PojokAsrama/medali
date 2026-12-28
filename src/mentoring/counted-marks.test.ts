// Sample Tahun akademik of this file: 2697 to 2697.
// Sample NIMs of this file: 9962010000 to 9962010099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  accounts,
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMemberChanges,
  mentorGroupMembers,
  mentorGroupPastMembers,
  mentorGroups,
  students,
  studyPrograms,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { countedMarks, marksOfStudents } from "./counted-marks";
import { readFilledMeetings } from "./filled-meetings";
import { addTestMeeting } from "./test-meetings";
import { cancelTestRegroup, fixTestRegroup } from "./test-regroupings";

const inTestDatabase = withTestDatabase();

async function addRecords(db: Database) {
  const [program] = await db
    .insert(studyPrograms)
    .values({ name: "UJITANDA", code: "UJITANDA" })
    .returning();
  const [period] = await db
    .insert(academicPeriods)
    .values({
      startYear: 2697,
      term: "odd",
      startsOn: "2697-08-01",
      endsOn: "2698-01-31",
    })
    .returning();
  const [by] = await db
    .insert(accounts)
    .values({ name: "Pengasuh Uji Tanda" })
    .returning();
  if (!program || !period || !by) throw new Error("The records are missing.");
  const place = {
    studyProgramId: program.id,
    entryPath: "regular",
    cohortYear: 2026,
  } as const;
  const [ani, budi] = await db
    .insert(students)
    .values(
      ["9962010001", "9962010002"].map((nim) => ({
        ...place,
        nim,
        name: `Uji Tanda ${nim}`,
        sex: "female" as const,
      })),
    )
    .returning();
  const [old, formed, other] = await db
    .insert(mentorGroups)
    .values(
      [1, 2, 3].map((number) => ({
        ...place,
        stage: 1,
        number,
        startsOn: "2697-08-01",
      })),
    )
    .returning();
  if (!ani || !budi || !old || !formed || !other) {
    throw new Error("The records are missing.");
  }
  return {
    periodId: period.id,
    by: by.id,
    ani: ani.id,
    budi: budi.id,
    old: old.id,
    formed: formed.id,
    other: other.id,
  };
}

type Records = Awaited<ReturnType<typeof addRecords>>;

async function put(db: Database, groupId: string, studentIds: string[]) {
  await db
    .insert(mentorGroupMembers)
    .values(studentIds.map((studentId) => ({ groupId, studentId })));
}

/** Ani moves from the old group to the formed one, which keeps meeting 3 on. */
async function regroup(db: Database, records: Records): Promise<string> {
  await put(db, records.old, [records.ani]);
  const id = await fixTestRegroup(db, {
    periodId: records.periodId,
    day: "2697-10-01",
    by: records.by,
    old: { [records.old]: 2 },
    formed: [records.formed],
  });
  await put(db, records.formed, [records.ani]);
  return id;
}

/** Ticks groups in the draft of the next regrouping, which fixes nothing. */
async function tick(db: Database, records: Records, groupIds: string[]) {
  const [draft] = await db
    .insert(cohortAssignments)
    .values({
      stage: 1,
      periodId: records.periodId,
      round: 2,
      status: "draft",
      targetSize: 30,
      method: "by_class",
      savedAt: new Date(),
      savedBy: records.by,
    })
    .returning();
  if (!draft) throw new Error("The draft was not added.");
  await db.insert(cohortAssignmentOldGroups).values(
    groupIds.map((groupId) => ({
      assignmentId: draft.id,
      groupId,
      lastMeeting: 1,
    })),
  );
}

/** Saves a meeting of a group where these students are marked. */
function meet(
  db: Database,
  { periodId, by }: Records,
  groupId: string,
  number: number,
  marks: Parameters<typeof addTestMeeting>[2],
  savedAt = new Date("2697-09-01"),
) {
  const meeting = { groupId, periodId, number, savedBy: by, savedAt };
  return addTestMeeting(db, meeting, marks);
}

async function marksOf(db: Database, { periodId }: Records, id: string) {
  const marks = countedMarks(db, periodId, marksOfStudents([id]));
  const rows = await db.select().from(marks).orderBy(marks.number);
  return rows.map((row) => [row.number, row.mark]);
}

describe("countedMarks", () => {
  it("takes the marks of the old and the new group, each meeting once", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await regroup(db, records);
      const { ani, old, formed } = records;
      await meet(db, records, old, 1, { [ani]: "absent" });
      await meet(db, records, formed, 3, { [ani]: "present" });

      expect(await marksOf(db, records, ani)).toEqual([
        [1, "absent"],
        [3, "present"],
      ]);
    });
  });

  it("counts the mark of a cancelled new group until the old mentor fills in the same meeting", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await regroup(db, records);
      const { ani, old, formed, by } = records;
      const later = new Date("2697-12-01");
      await meet(db, records, formed, 3, { [ani]: "present" }, later);
      await cancelTestRegroup(db, id, by);

      expect(await marksOf(db, records, ani)).toEqual([[3, "present"]]);

      await meet(db, records, old, 3, { [ani]: "sick" });
      expect(await marksOf(db, records, ani)).toEqual([[3, "sick"]]);
    });
  });

  it("prefers a Kelompok lama to a cancelled group saved later", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await regroup(db, records);
      const { ani, old, other, by } = records;
      await meet(db, records, old, 1, { [ani]: "absent" });
      const later = new Date("2697-12-01");
      await meet(db, records, other, 1, { [ani]: "present" }, later);
      await db
        .update(mentorGroups)
        .set({ endedAt: new Date(), endedBy: by, formedIn: id })
        .where(eq(mentorGroups.id, other));

      expect(await marksOf(db, records, ani)).toEqual([[1, "absent"]]);
    });
  });
});

describe("countedMarks after a cancel", () => {
  it("counts one mark also once staff untick the old group in the draft", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await regroup(db, records);
      const { ani, old, formed, by } = records;
      const later = new Date("2697-12-01");
      await meet(db, records, formed, 3, { [ani]: "present" }, later);
      await cancelTestRegroup(db, id, by);
      await db.delete(cohortAssignmentOldGroups);
      expect(await marksOf(db, records, ani)).toEqual([[3, "present"]]);

      await meet(db, records, old, 3, { [ani]: "sick" });

      expect(await marksOf(db, records, ani)).toEqual([[3, "sick"]]);
    });
  });

  it("counts the newest of two cancelled groups while there is no other", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await regroup(db, records);
      const { ani, formed, other, by } = records;
      const later = new Date("2697-12-01");
      await meet(db, records, formed, 3, { [ani]: "present" });
      await meet(db, records, other, 3, { [ani]: "sick" }, later);
      await cancelTestRegroup(db, id, by);
      await db
        .update(mentorGroups)
        .set({ endedAt: new Date(), endedBy: by, formedIn: id })
        .where(eq(mentorGroups.id, other));

      expect(await marksOf(db, records, ani)).toEqual([[3, "sick"]]);
    });
  });
});

describe("countedMarks of a student moved by hand", () => {
  it("keeps both marks also while a draft ticks both groups", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { ani, old, other } = records;
      await put(db, other, [ani]);
      await meet(db, records, old, 1, { [ani]: "present" });
      await meet(db, records, other, 1, { [ani]: "present" });

      await tick(db, records, [old, other]);

      expect(await marksOf(db, records, ani)).toHaveLength(2);
    });
  });

  it("counts the group the regrouping took them out of, whichever is saved last", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { ani, old, formed, other, periodId, by } = records;
      const later = new Date("2697-12-01");
      await meet(db, records, other, 1, { [ani]: "absent" }, later);
      await meet(db, records, old, 1, { [ani]: "present" });
      await put(db, old, [ani]);
      await fixTestRegroup(db, {
        periodId,
        day: "2697-10-01",
        by,
        old: { [old]: 1, [other]: 1 },
        formed: [formed],
      });
      await put(db, formed, [ani]);

      expect(await marksOf(db, records, ani)).toEqual([[1, "present"]]);
    });
  });

  it("keeps the marks of both groups, also for the same meeting", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { ani, formed, other } = records;
      await put(db, formed, [ani]);
      await meet(db, records, formed, 1, { [ani]: "present" });
      await meet(db, records, other, 1, { [ani]: "present" });

      expect(await marksOf(db, records, ani)).toHaveLength(2);
    });
  });
});

describe("readFilledMeetings", () => {
  it("counts for a new group its own lists and those its members bring, each meeting once", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await regroup(db, records);
      const { ani, budi, old, formed, periodId } = records;
      await put(db, formed, [budi]);
      await meet(db, records, old, 1, { [ani]: "present" });
      await meet(db, records, old, 2, { [ani]: "present" });
      await meet(db, records, formed, 2, { [budi]: "present" });
      await meet(db, records, formed, 3, { [ani]: "present" });

      const filled = await readFilledMeetings(db, [old, formed], periodId);

      expect(filled.get(formed)).toBe(3);
      expect(filled.get(old)).toBe(2);
    });
  });

  it("brings nothing to a group no regrouping touched", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await regroup(db, records);
      const { ani, old, other, periodId } = records;
      await meet(db, records, old, 1, { [ani]: "present" });
      await db
        .delete(mentorGroupMembers)
        .where(eq(mentorGroupMembers.studentId, ani));
      await put(db, other, [ani]);

      const filled = await readFilledMeetings(db, [other], periodId);

      expect(filled.get(other)).toBeUndefined();
    });
  });

  it("gives a group back in force what the cancelled one filled in, ticked or not, and not another group", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const id = await regroup(db, records);
      const { ani, old, formed, other, periodId, by } = records;
      await meet(db, records, formed, 3, { [ani]: "present" });
      await cancelTestRegroup(db, id, by);
      await db.delete(cohortAssignmentOldGroups);

      const back = await readFilledMeetings(db, [old, other], periodId);
      expect([...back]).toEqual([[old, 1]]);

      await db.delete(mentorGroupMembers);
      await put(db, other, [ani]);
      await db.insert(mentorGroupMemberChanges).values({
        studentId: ani,
        groupBefore: old,
        groupAfter: other,
        changedBy: by,
        changedAt: new Date(Date.now() + 1000),
      });

      const moved = await readFilledMeetings(db, [old, other], periodId);
      expect([...moved]).toEqual([]);
    });
  });

  it.each(["cancelled", "ended when its last member left"])(
    "does not follow a student who left the new group before it was %s",
    async (how) => {
      await inTestDatabase(async (db) => {
        const records = await addRecords(db);
        const id = await regroup(db, records);
        const { ani, formed, other, periodId, by } = records;
        await meet(db, records, formed, 3, { [ani]: "present" });
        // As a student leaves for a group of another Tahapan.
        await db.delete(mentorGroupMembers);
        await db.insert(mentorGroupMemberChanges).values({
          studentId: ani,
          groupBefore: formed,
          groupAfter: null,
          changedBy: by,
          changedAt: new Date(Date.now() - 1000),
        });
        await db
          .insert(mentorGroupPastMembers)
          .values({ groupId: formed, studentId: ani });
        await put(db, other, [ani]);
        if (how === "cancelled") {
          await db
            .update(cohortAssignments)
            .set({ status: "cancelled" })
            .where(eq(cohortAssignments.id, id));
        }
        await db
          .update(mentorGroups)
          .set({ endedAt: new Date(), endedBy: by })
          .where(eq(mentorGroups.id, formed));

        const filled = await readFilledMeetings(db, [other], periodId);

        expect([...filled]).toEqual([]);
      });
    },
  );
});
