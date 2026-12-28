// Sample Tahun akademik of this file: 2695 to 2696.
// Sample NIMs of this file: 9962009000 to 9962009099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import { ROLE_IDS } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { cohortAssignmentOldGroups, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { MarksByStudent } from "@/mentoring/meeting-ids";
import {
  cancelTestRegroup,
  fixTestRegroup,
} from "@/mentoring/test-regroupings";
import { listAttendanceGroups, mayFillInFor } from "./attendance-groups";
import { NOT_SAVED_YET } from "./attendance-input";
import { listOldAttendanceGroups } from "./old-attendance-groups";
import { readOthersLists } from "./others-lists";
import {
  GROUP_NOT_HELD,
  NOBODY_HAS_MEETING,
  NOT_THE_MEMBERS,
  saveAttendance,
} from "./save-attendance";
import { SCORED_GROUP_NOT_HELD, saveScores } from "./save-scores";
import {
  addTestPeriod,
  type TestPeriod,
  testMarksOf,
  testMeetingsOf,
} from "./test-meetings";
import {
  addTestAccount,
  addTestGroup,
  addTestMembers,
  addTestProgram,
  addTestStudent,
} from "./test-records";
import { attendanceRowsFor, filledRowsFor } from "./visible-attendance";

const inTestDatabase = withTestDatabase();

/** The day of the regrouping, before the day the checks save on. */
const DAY = "2695-10-01";

interface Records {
  period: TestPeriod;
  head: AccountForAccess;
  oldMentor: AccountForAccess;
  newMentor: AccountForAccess;
  oldGroup: string;
  newGroup: string;
  regrouping: string;
  /** Came from the old group. */
  ani: string;
  /** Came from the old group and is on Cuti. */
  onLeave: string;
  /** Had no group before. */
  baru: string;
}

/** A regrouping whose old group keeps the meetings 1 and 2. */
async function addRecords(db: Database): Promise<Records> {
  const program = await addTestProgram(db, "UJIKELOMPOKLAMA");
  const period = await addTestPeriod(db, 2695);
  const head = await addTestAccount(db, "Kepala Uji Lama", ["head_of_unit"]);
  const oldMentor = await addTestAccount(db, "Pengasuh Uji Lama", ["mentor"]);
  const newMentor = await addTestAccount(db, "Pengasuh Uji Baru", ["mentor"]);
  const ani = await addTestStudent(db, program, {
    nim: "9962009001",
    name: "Ani Uji Lama",
  });
  const onLeave = await addTestStudent(db, program, {
    nim: "9962009002",
    name: "Cuti Uji Lama",
    status: "on_leave",
  });
  const baru = await addTestStudent(db, program, {
    nim: "9962009003",
    name: "Baru Uji Lama",
  });
  const oldGroup = await addTestGroup(db, program, {
    number: 1,
    memberIds: [ani, onLeave],
    mentorId: oldMentor.id,
  });
  const newGroup = await addTestGroup(db, program, {
    number: 2,
    memberIds: [baru],
    mentorId: newMentor.id,
  });
  const regrouping = await fixTestRegroup(db, {
    periodId: period.id,
    day: DAY,
    by: head.id,
    old: { [oldGroup]: 2 },
    formed: [newGroup],
  });
  await addTestMembers(db, newGroup, [ani]);
  return {
    period,
    head,
    oldMentor,
    newMentor,
    oldGroup,
    newGroup,
    regrouping,
    ani,
    onLeave,
    baru,
  };
}

function save(
  db: Database,
  records: Records,
  actor: AccountForAccess,
  sent: {
    groupId: string;
    number: number;
    marks: MarksByStudent;
    heldOn?: string;
    version?: number;
  },
) {
  const input = {
    heldOn: "2695-09-10",
    topic: "Topik uji",
    version: NOT_SAVED_YET,
    ...sent,
  };
  return saveAttendance(db, actor, input, records.period.day);
}

describe("the lists of a Kelompok lama", () => {
  it("are filled in and corrected by its old mentor for the Aktif members of then", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { oldMentor, oldGroup: groupId, ani } = records;

      const saved = await save(db, records, oldMentor, {
        groupId,
        number: 2,
        marks: { [ani]: "present" },
      });

      if (!saved.ok) throw new Error(saved.error);
      const again = await save(db, records, oldMentor, {
        groupId,
        number: 2,
        marks: { [ani]: "sick" },
        version: saved.value.version,
      });
      expect(again.ok).toBe(true);
      const [meeting] = await testMeetingsOf(db, groupId);
      if (!meeting) throw new Error("No meeting was kept.");
      expect(meeting.savedBy).toBe(oldMentor.id);
      expect(await testMarksOf(db, meeting.id)).toEqual({ [ani]: "sick" });
    });
  });

  it("are refused after the last meeting, after the day of the regrouping, and to anyone but its mentor", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { oldMentor, newMentor, head, oldGroup: groupId, ani } = records;
      const marks: MarksByStudent = { [ani]: "present" };
      const first = { groupId, number: 1, marks };

      const later = { ...first, number: 3 };
      expect((await save(db, records, oldMentor, later)).ok).toBe(false);
      const lateDay = { ...first, heldOn: "2695-10-02" };
      expect((await save(db, records, oldMentor, lateDay)).ok).toBe(false);
      expect(await save(db, records, newMentor, first)).toEqual(GROUP_NOT_HELD);
      expect((await save(db, records, head, first)).ok).toBe(false);
      expect(await testMeetingsOf(db, groupId)).toEqual([]);
    });
  });

  it("are refused to an account of any role that is not its mentor", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { oldGroup: groupId, ani } = records;
      const marks: MarksByStudent = { [ani]: "present" };

      for (const role of ROLE_IDS) {
        const other = await addTestAccount(db, `Uji Peran ${role}`, [role]);
        const sent = { groupId, number: 1, marks };
        expect((await save(db, records, other, sent)).ok).toBe(false);
      }
      expect(await testMeetingsOf(db, groupId)).toEqual([]);
    });
  });

  it("are refused once its period is over", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const next = await addTestPeriod(db, 2696);
      const { oldMentor, oldGroup: groupId, ani } = records;

      const saved = await save(db, { ...records, period: next }, oldMentor, {
        groupId,
        number: 1,
        marks: { [ani]: "present" },
      });

      expect(saved).toEqual(GROUP_NOT_HELD);
    });
  });

  it("take no new scores", async () => {
    await inTestDatabase(async (db) => {
      const { oldMentor, oldGroup, period } = await addRecords(db);
      const input = {
        groupId: oldGroup,
        indicatorsVersion: "",
        scores: {},
        basedOn: {},
      };

      const saved = await saveScores(db, oldMentor, input, period.day);

      expect(saved).toEqual(SCORED_GROUP_NOT_HELD);
    });
  });

  it("are listed for its old mentor only, until the regrouping is cancelled", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { oldMentor, newMentor, head, period, oldGroup } = records;
      const oldOf = async (account: AccountForAccess) => {
        const limit = attendanceRowsFor(account);
        if (limit === null) throw new Error("The account reads attendance.");
        const fillLimit = filledRowsFor(account);
        const old = await listOldAttendanceGroups(db, fillLimit, period.id);
        const inForce = await listAttendanceGroups(db, limit);
        return {
          old: old.map((group) => [group.id, group.old]),
          isInForce: inForce.some((group) => group.id === oldGroup),
        };
      };

      expect(await oldOf(oldMentor)).toEqual({
        old: [[oldGroup, { lastMeeting: 2, regroupedOn: DAY }]],
        isInForce: false,
      });
      expect((await oldOf(newMentor)).old).toEqual([]);
      expect((await oldOf(head)).old).toEqual([]);

      await cancelTestRegroup(db, records.regrouping, head.id);
      expect(await oldOf(oldMentor)).toEqual({ old: [], isInForce: true });
    });
  });
});

describe("the lists of a Kelompok lama of a mentor with another role", () => {
  it.each(["director", "head_of_unit"] as const)(
    "are offered to and taken from one who is also %s",
    async (role) => {
      await inTestDatabase(async (db) => {
        const records = await addRecords(db);
        const { period, oldGroup: groupId, ani } = records;
        const actor: AccountForAccess = {
          ...records.oldMentor,
          roles: ["mentor", role],
        };

        const fillLimit = filledRowsFor(actor);
        const old = await listOldAttendanceGroups(db, fillLimit, period.id);

        expect(attendanceRowsFor(actor)?.kind).toBe("all");
        expect(old.map((group) => group.id)).toEqual([groupId]);
        expect(mayFillInFor(fillLimit, old[0]?.mentor?.id ?? null)).toBe(true);
        const sent = {
          groupId,
          number: 1,
          marks: { [ani]: "present" },
        } as const;
        expect((await save(db, records, actor, sent)).ok).toBe(true);
      });
    },
  );
});

describe("the lists of a group back in force after a cancel", () => {
  it("show what the new mentor filled in, also once the draft does not tick it", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { newMentor, newGroup, oldGroup, ani, baru, period } = records;
      const sent = {
        groupId: newGroup,
        number: 3,
        marks: { [ani]: "present", [baru]: "present" },
      } as const;
      expect((await save(db, records, newMentor, sent)).ok).toBe(true);
      await cancelTestRegroup(db, records.regrouping, records.head.id);
      await db.delete(cohortAssignmentOldGroups);

      const { carried, unfilled } = await readOthersLists(
        db,
        oldGroup,
        period.id,
        [],
        [ani],
      );

      expect(carried).toMatchObject([
        { studentId: ani, mark: "present", mentor: "Pengasuh Uji Baru" },
      ]);
      expect(unfilled).toEqual([]);
    });
  });
});

describe("the lists of a new group", () => {
  it("hold only who has not had the meeting with an old mentor", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { newMentor, newGroup: groupId, ani, baru } = records;
      const both: MarksByStudent = { [ani]: "present", [baru]: "present" };
      const own: MarksByStudent = { [baru]: "present" };

      const withAll = { groupId, number: 2, marks: both };
      expect(await save(db, records, newMentor, withAll)).toEqual(
        NOT_THE_MEMBERS,
      );
      const withOwn = { groupId, number: 2, marks: own };
      expect((await save(db, records, newMentor, withOwn)).ok).toBe(true);
      const next = { groupId, number: 3, marks: own };
      expect(await save(db, records, newMentor, next)).toEqual(NOT_THE_MEMBERS);
      const whole = { groupId, number: 3, marks: both };
      expect((await save(db, records, newMentor, whole)).ok).toBe(true);
    });
  });

  it("are refused where every member had the meeting with an old mentor", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { newMentor, newGroup: groupId, baru } = records;
      await db
        .update(students)
        .set({ status: "inactive" })
        .where(eq(students.id, baru));

      const saved = await save(db, records, newMentor, {
        groupId,
        number: 1,
        marks: {},
      });

      expect(saved).toEqual(NOBODY_HAS_MEETING);
    });
  });
});
