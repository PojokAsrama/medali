// Sample Tahun akademik of this file: 2699 to 2699.
// Sample NIMs of this file: 9900010000 to 9900010099.
import { describe, expect, it } from "vitest";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import { academicPeriods } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestMeeting } from "@/mentoring/test-meetings";
import { fixTestRegroup } from "@/mentoring/test-regroupings";
import { listGroups } from "./group-list";
import {
  groupListAddress,
  NO_FILTERS,
  readGroupListParams,
} from "./group-list-address";
import { readGroupNumbers } from "./group-numbers";
import { readOldGroup } from "./old-group-page";
import {
  addTestGroup,
  addTestMembers,
  addTestMentor,
  addTestMentorLine,
  addTestProgram,
  addTestStudent,
} from "./test-records";

const inTestDatabase = withTestDatabase();

function onlyProgram(id: number): RowLimit {
  return { kind: "some", studyProgramIds: [id], menteesOf: [], studentIds: [] };
}

const DAY = "2699-10-01";

/** A Kelompok lama of 2 members with meeting 1 saved, and a new group. */
async function addRecords(db: Database) {
  const program = await addTestProgram(db, "UJIHALAMANLAMA");
  const other = await addTestProgram(db, "UJIHALAMANLAIN");
  const mentor = await addTestMentor(db, { name: "Pengasuh Uji Halaman" });
  const head = await addTestMentor(db, { name: "Kepala Uji Halaman" });
  const [period] = await db
    .insert(academicPeriods)
    .values({
      startYear: 2699,
      term: "odd",
      startsOn: "2699-08-01",
      endsOn: "2700-01-31",
    })
    .returning({ id: academicPeriods.id });
  if (!period) throw new Error("The period was not added.");
  const place = { cohortYear: 2026, name: "Anggota Uji Halaman" };
  const ani = await addTestStudent(db, program, {
    ...place,
    nim: "9900010001",
  });
  const budi = await addTestStudent(db, program, {
    ...place,
    nim: "9900010002",
    status: "on_leave",
  });
  const old = await addTestGroup(db, program, {});
  const formed = await addTestGroup(db, program, { number: 2 });
  await addTestMentorLine(db, old, mentor);
  await addTestMembers(db, old, [ani, budi]);
  const saved = { groupId: old, periodId: period.id, savedBy: mentor };
  await addTestMeeting(db, { ...saved, number: 1 }, { [ani]: "present" });
  await fixTestRegroup(db, {
    periodId: period.id,
    day: DAY,
    by: head,
    old: { [old]: 2 },
    formed: [formed],
  });
  await addTestMembers(db, formed, [ani]);
  return { program, other, old, formed, ani, budi };
}

describe("the choice Kelompok lama of the list", () => {
  it("lists the old groups with who they held, apart from the groups in force and their numbers", async () => {
    await inTestDatabase(async (db) => {
      const { program, other, old, formed } = await addRecords(db);
      const own = onlyProgram(program);

      const inForce = await listGroups(db, own, NO_FILTERS, 1);
      const isOld = { ...NO_FILTERS, isOld: true };
      const listed = await listGroups(db, own, isOld, 1);

      expect(inForce.groups.map((group) => group.id)).toEqual([formed]);
      expect(listed.groups).toMatchObject([
        {
          id: old,
          members: 1,
          mentorName: "Pengasuh Uji Halaman",
          regroupedOn: DAY,
        },
      ]);
      expect(await readGroupNumbers(db, own)).toMatchObject({
        groups: 1,
        members: 1,
      });
      const outside = await listGroups(db, onlyProgram(other), isOld, 1);
      expect(outside.matching).toBe(0);
    });
  });

  it("is kept in the address", () => {
    const address = groupListAddress({ ...NO_FILTERS, isOld: true });

    expect(address).toBe("/pengasuh/kelompok?jenis=lama");
    const { filters } = readGroupListParams({ jenis: "lama" });
    expect(filters.isOld).toBe(true);
  });
});

describe("readOldGroup", () => {
  it("gives who regrouped it and when, its meetings and the members it held", async () => {
    await inTestDatabase(async (db) => {
      const { program, old, ani, budi } = await addRecords(db);

      const answer = await readOldGroup(db, onlyProgram(program), old, null);

      if (answer.kind !== "found") throw new Error(answer.kind);
      const { regrouping, meetings, members, memberCounts } = answer.group;
      expect(regrouping).toEqual({
        round: 1,
        day: DAY,
        reason: "Uji perombakan",
        by: "Kepala Uji Halaman",
      });
      expect(
        meetings.map((one) => [one.number, one.saved?.present, one.isPassedOn]),
      ).toEqual([
        [1, 1, false],
        [2, undefined, false],
        [3, undefined, true],
        [4, undefined, true],
      ]);
      expect(members.map((member) => member.id).sort()).toEqual(
        [ani, budi].sort(),
      );
      expect(memberCounts.counted).toBe(1);
    });
  });

  it("refuses an account of another program, and finds no group in force", async () => {
    await inTestDatabase(async (db) => {
      const { program, other, old, formed } = await addRecords(db);

      const refused = await readOldGroup(db, onlyProgram(other), old, null);
      expect(refused).toEqual({ kind: "refused" });
      const inForce = await readOldGroup(
        db,
        onlyProgram(program),
        formed,
        null,
      );
      expect(inForce).toEqual({ kind: "not_found" });
      const none = await readOldGroup(db, { kind: "all" }, "x", null);
      expect(none).toEqual({ kind: "not_found" });
    });
  });
});
