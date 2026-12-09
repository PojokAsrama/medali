import { describe, expect, it } from "vitest";
import {
  countDraftStudents,
  type PlacedStudent,
  studentsOutside,
} from "./draft-students";

function student(id: string, more: Partial<PlacedStudent> = {}): PlacedStudent {
  return {
    id,
    studyProgramId: 1,
    entryPath: "regular",
    cohortYear: 2025,
    ...more,
  };
}

const GROUPS = [
  {
    studyProgramId: 1,
    entryPath: "regular" as const,
    cohortYear: 2025,
    members: [{ id: "s1" }, { id: "s2" }],
  },
  {
    studyProgramId: 2,
    entryPath: "regular" as const,
    cohortYear: 2025,
    members: [{ id: "s3" }],
  },
];

const WAITING = [
  student("s1"),
  student("s2"),
  student("s3", { studyProgramId: 2 }),
];

describe("countDraftStudents", () => {
  it("counts nobody while every waiting student is in a group of their program studi and jalur", () => {
    expect(countDraftStudents(GROUPS, WAITING)).toEqual({
      outsideDraft: 0,
      inWrongGroup: 0,
      inOtherCohort: 0,
    });
  });

  it("counts the waiting students who are in no group of the draft", () => {
    const waiting = [...WAITING, student("s4"), student("s5")];

    expect(countDraftStudents(GROUPS, waiting)).toEqual({
      outsideDraft: 2,
      inWrongGroup: 0,
      inOtherCohort: 0,
    });
  });

  it("counts the members whose program studi or jalur is not that of their group any more", () => {
    const waiting = [
      student("s1", { studyProgramId: 2 }),
      student("s2", { entryPath: "transfer" }),
      student("s3", { studyProgramId: 2 }),
    ];

    expect(countDraftStudents(GROUPS, waiting)).toEqual({
      outsideDraft: 0,
      inWrongGroup: 2,
      inOtherCohort: 0,
    });
  });

  it("counts nobody added by hand to a group of another program studi or jalur, while their own stays as it was", () => {
    const groups = [
      ...GROUPS,
      {
        studyProgramId: 3,
        entryPath: "transfer" as const,
        cohortYear: 2025,
        members: [
          {
            id: "s4",
            placedIn: { studyProgramId: 1, entryPath: "regular" as const },
          },
        ],
      },
    ];

    expect(countDraftStudents(groups, [...WAITING, student("s4")])).toEqual({
      outsideDraft: 0,
      inWrongGroup: 0,
      inOtherCohort: 0,
    });
    expect(
      countDraftStudents(groups, [
        ...WAITING,
        student("s4", { studyProgramId: 2 }),
      ]),
    ).toEqual({ outsideDraft: 0, inWrongGroup: 1, inOtherCohort: 0 });
  });

  it("counts the members whose angkatan is not that of their group, whatever their place", () => {
    const waiting = [
      student("s1", { cohortYear: 2024 }),
      student("s2"),
      student("s3", { studyProgramId: 2, cohortYear: 2023 }),
    ];

    expect(countDraftStudents(GROUPS, waiting)).toEqual({
      outsideDraft: 0,
      inWrongGroup: 0,
      inOtherCohort: 2,
    });
  });

  it("leaves a member who does not wait for a group any more to the check of the penetapan", () => {
    expect(countDraftStudents(GROUPS, [student("s1")])).toEqual({
      outsideDraft: 0,
      inWrongGroup: 0,
      inOtherCohort: 0,
    });
  });
});

describe("studentsOutside", () => {
  it("gives the waiting students that no group of the draft holds, in their order", () => {
    const waiting = [student("s4"), ...WAITING, student("s0")];

    expect(studentsOutside(GROUPS, waiting).map((one) => one.id)).toEqual([
      "s4",
      "s0",
    ]);
  });
});
