// Sample NIMs of this file: 9900013700 to 9900013799.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { mentorGroups, students } from "@/db/schema";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { changeStudent } from "./change-student";
import { inputStudent } from "./input-student";
import type { StudentInput } from "./student-input";
import { membersOf } from "./test-group-reads";
import {
  addTestActor,
  addTestMentorGroup,
  addTestProgram,
} from "./test-records";

const own = withOwnTestDatabase("tahapsamaan");

function studentOf(nim: string, studyProgramId: number): StudentInput {
  return {
    nim,
    name: "Tahap Uji",
    email: null,
    studyProgramId,
    entryPath: "regular",
    sex: "female",
    religion: "islam",
    birthDate: "2005-08-17",
    birthPlace: "Kota Contoh",
    cohortYear: 2026,
    className: null,
    province: null,
    originAgency: null,
    status: "active",
    semester: 1,
    stage: 1,
    isAffirmation: false,
    isSeedling: false,
    isInternational: false,
    isBlended: false,
  };
}

async function idOf(db: Database, nim: string): Promise<string> {
  const [found] = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.nim, nim));
  if (!found) throw new Error("The student was not added.");
  return found.id;
}

describe("a group's last member moved to another Tahapan while a new student is put in it", () => {
  it("keeps the group in force with the new student when the new student was first", async () => {
    const db = own.db;
    const program = await addTestProgram(db, "Prodi Tahap Bersamaan");
    const staff = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
    const mentor = await addTestActor(db, "Pengasuh Uji", ["mentor"]);
    const group = await addTestMentorGroup(db, program, {
      number: 1,
      memberIds: [],
      mentorId: mentor.id,
    });
    const last = studentOf("9900013701", program);
    const added = await inputStudent(db, staff, last, group);
    if (!added.ok) throw new Error(added.error);
    const newcomer = studentOf("9900013702", program);

    const both = await own.atOnce(
      (tx) => inputStudent(tx, staff, newcomer, group),
      (other) =>
        changeStudent(
          other,
          staff,
          { ...last, stage: 2, semester: 3 },
          { mentorGroupId: null, openedGroupId: group, version: 1 },
        ),
    );

    expect(both).toEqual({
      sooner: { ok: true, value: null },
      later: { ok: true, value: null },
    });
    expect(await membersOf(db, group)).toEqual([await idOf(db, newcomer.nim)]);
    const [stored] = await db
      .select({ endedAt: mentorGroups.endedAt })
      .from(mentorGroups)
      .where(eq(mentorGroups.id, group));
    expect(stored?.endedAt).toBeNull();
  });
});
