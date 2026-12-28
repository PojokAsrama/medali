import { describe, expect, it } from "vitest";
import {
  type ClassStudent,
  classPreviewOf,
  splitByClass,
} from "./class-groups";

const PAJAK = {
  studyProgramId: 1,
  programName: "D3 Pajak",
  programCode: "D3PJK",
};
const AKUNTANSI = {
  studyProgramId: 2,
  programName: "D3 Akuntansi",
  programCode: "D3AK",
};

function student(
  id: string,
  className: string | null,
  more: Partial<ClassStudent> = {},
): ClassStudent {
  return { id, className, entryPath: "regular", ...PAJAK, ...more };
}

function namesOf(students: ClassStudent[], taken: string[] = []): string[] {
  return splitByClass(students, taken).groups.map((group) => group.name);
}

describe("splitByClass", () => {
  it("makes one group of each class, named after it", () => {
    const split = splitByClass(
      [student("a", "3-02"), student("b", "3-01"), student("c", "3-02")],
      [],
    );

    expect(split.groups).toEqual([
      expect.objectContaining({ name: "3-01", studentIds: ["b"] }),
      expect.objectContaining({ name: "3-02", studentIds: ["a", "c"] }),
    ]);
  });

  it("takes letter case and extra blanks as the same class", () => {
    const split = splitByClass(
      [
        student("a", "Kelas A"),
        student("b", "  kelas   a "),
        student("c", "KELAS A"),
      ],
      [],
    );

    expect(split.groups).toHaveLength(1);
    expect(split.groups[0]).toMatchObject({
      name: "Kelas A",
      studentIds: ["a", "b", "c"],
    });
  });

  it("orders the classes by number, not by letter", () => {
    expect(
      namesOf([student("a", "Kelas 10"), student("b", "Kelas 2")]),
    ).toEqual(["Kelas 2", "Kelas 10"]);
  });

  it("never mixes program studi or jalur, and tells their names apart", () => {
    const split = splitByClass(
      [
        student("a", "3-01"),
        student("b", "3-01", AKUNTANSI),
        student("c", "3-01", { entryPath: "transfer" }),
      ],
      [],
    );

    expect(split.groups).toEqual([
      expect.objectContaining({ name: "3-01 D3AK", studentIds: ["b"] }),
      expect.objectContaining({ name: "3-01 D3PJK", studentIds: ["a"] }),
      expect.objectContaining({ name: "3-01 D3PJK-AJ", studentIds: ["c"] }),
    ]);
  });

  it("adds the program studi to a name that a group in force has, in any letter case", () => {
    expect(namesOf([student("a", "Kelas A")], ["KELAS A"])).toEqual([
      "Kelas A D3PJK",
    ]);
  });

  it("numbers a name that is taken with its program studi too", () => {
    const taken = ["Kelas A", "Kelas A D3PJK"];

    expect(namesOf([student("a", "Kelas A")], taken)).toEqual([
      "Kelas A D3PJK (2)",
    ]);
  });

  it("cuts a long name to 40 characters", () => {
    expect(namesOf([student("a", "K".repeat(50))])).toEqual(["K".repeat(40)]);
  });

  it("keeps two long classes that are cut to the same name apart", () => {
    const names = namesOf([
      student("a", `${"K".repeat(45)}1`),
      student("b", `${"K".repeat(45)}2`),
    ]);

    expect(new Set(names).size).toBe(2);
    for (const name of names) expect(name.length).toBeLessThanOrEqual(40);
  });

  it("leaves a student without a class out, and counts them", () => {
    const split = splitByClass(
      [student("a", null), student("b", "  "), student("c", "3-01")],
      [],
    );

    expect(split.withoutClass).toBe(2);
    expect(split.groups.flatMap((group) => group.studentIds)).toEqual(["c"]);
  });
});

describe("classPreviewOf", () => {
  it("counts the members and names no student", () => {
    const split = splitByClass(
      [student("a", "3-01"), student("b", "3-01"), student("c", null)],
      [],
    );

    expect(classPreviewOf(split)).toEqual({
      groups: [
        {
          name: "3-01",
          programName: "D3 Pajak",
          entryPath: "regular",
          members: 2,
        },
      ],
      members: 2,
      withoutClass: 1,
    });
  });
});
