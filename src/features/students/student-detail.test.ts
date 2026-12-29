// Sample NIMs of this file: 9900001500 to 9900001599.
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { accounts } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readStudentDetail } from "./student-detail";
import {
  addTestActor,
  addTestMentorGroup,
  addTestProgram,
  addTestStudent,
} from "./test-records";

const inTestDatabase = withTestDatabase();

const NOT_FOUND = { kind: "not_found" };
const NO_SUCH_ID = "00000000-0000-4000-8000-000000000000";

/** Roles that see every student on their own screens and open no detail. */
const WIDE_WITHOUT_DETAIL = [
  "upk_staff",
  "counsellor",
  "assessor",
  "discipline_officer",
  "dorm_manager",
] as const;

function account(
  roles: RoleId[],
  studyProgramId: number | null = null,
): AccountForAccess {
  return { id: NO_SUCH_ID, roles, studyProgramId, studentId: null };
}

/** The detail while no academic period runs, which these checks do not read. */
function readDetail(db: Database, asking: AccountForAccess, id: string) {
  return readStudentDetail(db, asking, id, null);
}

/** Two programs, with one student in each. */
async function addRows(db: Database) {
  const own = await addTestProgram(db, "Prodi Uji Detail Sendiri");
  const other = await addTestProgram(db, "Prodi Uji Detail Lain");
  const inOwn = await addTestStudent(db, own, {
    nim: "9900001501",
    name: "Detail Uji Ani",
    entryPath: "transfer",
    originAgency: "Direktorat Jenderal Pajak",
    cohortYear: 2025,
    className: "2-01",
    province: "Bali",
    birthPlace: "Kota Contoh",
    isSeedling: true,
    status: "on_leave",
  });
  const inOther = await addTestStudent(db, other, {
    nim: "9900001502",
    name: "Detail Uji Budi",
  });
  return { own, other, inOwn, inOther };
}

describe("readStudentDetail", () => {
  it("gives Ketua Program Studi a student of their own program", async () => {
    await inTestDatabase(async (db) => {
      const { own, inOwn } = await addRows(db);

      const answer = await readDetail(
        db,
        account(["head_of_program"], own),
        inOwn,
      );

      expect(answer).toEqual({
        kind: "found",
        student: {
          id: inOwn,
          nim: "9900001501",
          name: "Detail Uji Ani",
          status: "on_leave",
          isAffirmation: false,
          isSeedling: true,
          isInternational: false,
          isBlended: false,
          studyProgram: "Prodi Uji Detail Sendiri",
          entryPath: "transfer",
          originAgency: "Direktorat Jenderal Pajak",
          cohortYear: 2025,
          className: "2-01",
          province: "Bali",
          birthPlace: "Kota Contoh",
          sex: "female",
          semester: 1,
          stage: 1,
          oldGroups: [],
          mentorGroup: null,
          residence: null,
        },
      });
    });
  });

  it("gives the student's kelompok pengasuhan with its mentor", async () => {
    await inTestDatabase(async (db) => {
      const { own, inOwn } = await addRows(db);
      const mentor = await addTestActor(db, "Detail Uji Pengasuh", ["mentor"]);
      const groupId = await addTestMentorGroup(db, own, {
        number: 2,
        memberIds: [inOwn],
        mentorId: mentor.id,
      });

      const answer = await readDetail(
        db,
        account(["head_of_program"], own),
        inOwn,
      );

      expect(answer).toMatchObject({
        kind: "found",
        student: {
          oldGroups: [],
          mentorGroup: {
            id: groupId,
            number: 2,
            mentor: { name: "Detail Uji Pengasuh", since: "2026-09-01" },
            earlierMentors: [],
          },
        },
      });
    });
  });

  it("carries no address of a student whose account holds one", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Detail Alamat");
      const email = "detail.alamat@kampus.example";
      const studentId = await addTestStudent(db, program, {
        nim: "9900001504",
        name: "Detail Uji Alamat",
      });
      await db
        .insert(accounts)
        .values({ name: "Detail Uji Alamat", studentId, email });

      const answer = await readDetail(db, account(["head_of_unit"]), studentId);

      expect(answer).toMatchObject({
        kind: "found",
        student: { id: studentId },
      });
      expect(answer).not.toHaveProperty("student.email");
      expect(JSON.stringify(answer)).not.toContain(email);
    });
  });

  it("answers Ketua Program Studi as for no student when it is of another program", async () => {
    await inTestDatabase(async (db) => {
      const { own, inOther } = await addRows(db);
      const asking = account(["head_of_program"], own);

      expect(await readDetail(db, asking, inOther)).toEqual(NOT_FOUND);
      expect(await readDetail(db, asking, NO_SUCH_ID)).toEqual(NOT_FOUND);
    });
  });

  it.each(WIDE_WITHOUT_DETAIL)(
    "keeps Ketua Program Studi who is also %s to their own program",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { own, inOwn, inOther } = await addRows(db);
        const asking = account(["head_of_program", role], own);

        const first = await readDetail(db, asking, inOwn);
        const second = await readDetail(db, asking, inOther);

        expect(first.kind).toBe("found");
        expect(second).toEqual(NOT_FOUND);
      });
    },
  );

  it("answers a Ketua Program Studi without a program as for no student", async () => {
    await inTestDatabase(async (db) => {
      const { inOwn } = await addRows(db);

      const answer = await readDetail(db, account(["head_of_program"]), inOwn);

      expect(answer).toEqual(NOT_FOUND);
    });
  });

  it.each(["head_of_unit", "director"] as const)(
    "gives %s a student of any program",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { inOwn, inOther } = await addRows(db);

        const first = await readDetail(db, account([role]), inOwn);
        const second = await readDetail(db, account([role]), inOther);

        expect(first.kind).toBe("found");
        expect(second.kind).toBe("found");
      });
    },
  );

  it("gives Pengasuh the detail of a student of a group they hold today, with the Pengasuh line", async () => {
    await inTestDatabase(async (db) => {
      const { own, inOwn } = await addRows(db);
      const mentor = await addTestActor(db, "Detail Uji Pengasuh Sendiri", [
        "mentor",
      ]);
      await addTestMentorGroup(db, own, {
        number: 1,
        memberIds: [inOwn],
        mentorId: mentor.id,
      });
      const asking = { ...account(["mentor"]), id: mentor.id };

      const answer = await readDetail(db, asking, inOwn);

      expect(answer).toMatchObject({
        kind: "found",
        student: {
          id: inOwn,
          name: "Detail Uji Ani",
          mentorGroup: { mentor: { name: "Detail Uji Pengasuh Sendiri" } },
        },
      });
    });
  });

  it("answers Pengasuh as for no student when it is not their mentee: of another mentor's group, of a group held before, or in no group", async () => {
    await inTestDatabase(async (db) => {
      const { own, other, inOwn, inOther } = await addRows(db);
      const mentor = await addTestActor(db, "Detail Uji Pengasuh Lama", [
        "mentor",
      ]);
      const newMentor = await addTestActor(db, "Detail Uji Pengasuh Baru", [
        "mentor",
      ]);
      const inNoGroup = await addTestStudent(db, other, {
        nim: "9900001505",
        name: "Detail Uji Tanpa Kelompok",
      });
      await addTestMentorGroup(db, own, {
        number: 1,
        memberIds: [inOwn],
        mentorId: newMentor.id,
        earlierMentorId: mentor.id,
      });
      await addTestMentorGroup(db, other, {
        number: 1,
        memberIds: [inOther],
        mentorId: newMentor.id,
      });
      const asking = { ...account(["mentor"]), id: mentor.id };

      for (const studentId of [inOwn, inOther, inNoGroup, NO_SUCH_ID]) {
        expect(await readDetail(db, asking, studentId)).toEqual(NOT_FOUND);
      }
    });
  });

  it.each(WIDE_WITHOUT_DETAIL)(
    "keeps Pengasuh who is also %s to the detail of their own mentees",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { own, inOwn, inOther } = await addRows(db);
        const mentor = await addTestActor(db, "Detail Uji Pengasuh Rangkap", [
          "mentor",
          role,
        ]);
        await addTestMentorGroup(db, own, {
          number: 1,
          memberIds: [inOwn],
          mentorId: mentor.id,
        });
        const asking = { ...account(["mentor", role]), id: mentor.id };

        const first = await readDetail(db, asking, inOwn);
        const second = await readDetail(db, asking, inOther);

        expect(first.kind).toBe("found");
        expect(second).toEqual(NOT_FOUND);
      });
    },
  );

  it.each(["upk_staff", "student", "dorm_manager", "counsellor"] as const)(
    "refuses %s, who has no right to a detail",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { own, inOwn } = await addRows(db);
        const asking = { ...account([role], own), studentId: inOwn };

        const answer = await readDetail(db, asking, inOwn);

        expect(answer).toEqual({ kind: "refused" });
      });
    },
  );

  it("refuses a role without the right for a student who does not exist too", async () => {
    await inTestDatabase(async (db) => {
      const answer = await readDetail(db, account(["upk_staff"]), NO_SUCH_ID);

      expect(answer).toEqual({ kind: "refused" });
    });
  });

  it("answers for a removed student as for one who does not exist", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Detail Hapus");
      const removed = await addTestStudent(db, program, {
        nim: "9900001503",
        name: "Detail Uji Dihapus",
        deletedAt: new Date("2026-10-11T03:00:00Z"),
      });
      const asking = account(["head_of_unit"]);

      expect(await readDetail(db, asking, removed)).toEqual(NOT_FOUND);
      expect(await readDetail(db, asking, NO_SUCH_ID)).toEqual(NOT_FOUND);
    });
  });

  it.each(["", "9900001501", "abc", "' or 1=1 --", `${NO_SUCH_ID}x`])(
    "answers for the id %j as for a student who does not exist",
    async (id) => {
      await inTestDatabase(async (db) => {
        await addRows(db);

        const answer = await readDetail(db, account(["head_of_unit"]), id);

        expect(answer).toEqual(NOT_FOUND);
      });
    },
  );
});
