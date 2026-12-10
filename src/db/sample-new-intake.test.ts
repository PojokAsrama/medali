import { describe, expect, it } from "vitest";
import { jurusanOf } from "@/features/cohort-assignments/jurusan";
import { isUsualSize } from "@/ui/group-size";
import { SAMPLE_ACCOUNTS, SAMPLE_STUDENTS } from "./sample-data";
import { sampleFirstYears } from "./sample-dorms";
import {
  SAMPLE_MENTOR_OF_NEWEST_ONLY,
  SAMPLE_MENTORS_WITHOUT_GROUP,
} from "./sample-mentor-groups";
import {
  SAMPLE_NEW_INTAKE_PROGRAMS,
  sampleGroupedFirstYears,
  sampleNewIntake,
  sampleWaitingSeniors,
} from "./sample-new-intake";

const YEAR = 2026;
const newIntake = sampleNewIntake(YEAR);

function studentsOf(program: string): number {
  return newIntake.filter((s) => s.studyProgram === program).length;
}

/**
 * The groups a groups file of the sample would make: two in D3 Pajak, to
 * move a member between, and one in D3 Akuntansi.
 */
const SAMPLE_FILE_GROUPS = 3;

describe("the sample new angkatan", () => {
  it("is about 60 students of one angkatan in two program studi, all Reguler", () => {
    expect(newIntake.length).toBeGreaterThanOrEqual(50);
    expect(newIntake.length).toBeLessThanOrEqual(70);
    const programs = new Set(newIntake.map((student) => student.studyProgram));
    expect([...programs].sort()).toEqual(
      [...SAMPLE_NEW_INTAKE_PROGRAMS].sort(),
    );
    expect(programs.size).toBe(2);
    for (const student of newIntake) {
      expect(student.cohortYear).toBe(YEAR);
      expect(student.entryPath).toBe("regular");
    }
  });

  it("fills two usual groups in one program studi, to move a member between, and a small one in the other", () => {
    expect(studentsOf("D3 Pajak")).toBe(51);
    expect(studentsOf("D3 Akuntansi")).toBe(17);
    expect(isUsualSize(51 / 2)).toBe(true);
    expect(isUsualSize(17)).toBe(false);
  });

  it("has students of more than one kelas akademik in the program studi with two groups", () => {
    const classes = newIntake
      .filter((student) => student.studyProgram === "D3 Pajak")
      .map((student) => student.className);
    expect(new Set(classes).size).toBeGreaterThan(1);
  });

  it("has a mentor to choose for every group that is formed", () => {
    const toChoose = [
      ...SAMPLE_MENTORS_WITHOUT_GROUP,
      SAMPLE_MENTOR_OF_NEWEST_ONLY.name,
    ];
    expect(new Set(toChoose).size).toBe(SAMPLE_FILE_GROUPS);
  });

  it("gives every student what the list of members shows", () => {
    const sexes = new Set(newIntake.map((student) => student.sex));
    expect([...sexes].sort()).toEqual(["female", "male"]);
    for (const student of newIntake) {
      expect(student.nim).toMatch(/^\d{10}$/);
      expect(student.province).toBeTruthy();
      expect(student.className).toBeTruthy();
    }
  });

  it("is the students of the first year that the sample groups leave out", () => {
    const grouped = sampleGroupedFirstYears(YEAR);
    const nims = [...newIntake, ...grouped].map((student) => student.nim);
    expect(nims.sort()).toEqual(
      sampleFirstYears(YEAR)
        .map((student) => student.nim)
        .sort(),
    );
    expect(grouped.length).toBeGreaterThan(0);
    for (const student of grouped) {
      expect(SAMPLE_NEW_INTAKE_PROGRAMS).not.toContain(student.studyProgram);
    }
  });

  it("is of an angkatan no other sample student of its program studi belongs to", () => {
    const earlier = SAMPLE_STUDENTS.filter(
      (student) =>
        student.cohortYear === YEAR &&
        SAMPLE_NEW_INTAKE_PROGRAMS.includes(student.studyProgram),
    );
    expect(earlier).toEqual([]);
  });

  it("has a spare mentor of the jurusan of each of its program studi", () => {
    const spareUnits = SAMPLE_ACCOUNTS.filter((account) =>
      SAMPLE_MENTORS_WITHOUT_GROUP.includes(account.name),
    ).map((account) => account.unit);
    expect(spareUnits).toHaveLength(2);
    for (const program of SAMPLE_NEW_INTAKE_PROGRAMS) {
      expect(spareUnits).toContain(jurusanOf(program));
    }
  });
});

describe("the sample students of older angkatan who wait", () => {
  const seniors = sampleWaitingSeniors(YEAR);

  it("are a few of each of the three angkatan before the running one, in the programs of the new angkatan", () => {
    const years = seniors.map((student) => student.cohortYear);
    expect([...new Set(years)].sort()).toEqual([YEAR - 3, YEAR - 2, YEAR - 1]);
    for (const student of seniors) {
      expect(SAMPLE_NEW_INTAKE_PROGRAMS).toContain(student.studyProgram);
    }
  });

  it("share no NIM with another sample student", () => {
    const nims = [
      ...seniors,
      ...sampleFirstYears(YEAR),
      ...SAMPLE_STUDENTS,
    ].map((student) => student.nim);
    expect(new Set(nims).size).toBe(nims.length);
  });
});
