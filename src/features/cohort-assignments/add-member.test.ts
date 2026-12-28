import { describe, expect, it } from "vitest";
import {
  memberChoices,
  OUTSIDE_TITLE,
  placedByHand,
  REGROUPED_TITLE,
} from "./add-member";
import type { Place } from "./stored-assignment";

const PAJAK = { studyProgramId: 1, entryPath: "regular" } as const;
const ALIH = { studyProgramId: 1, entryPath: "transfer" } as const;

function member(id: string, place: Place = PAJAK, cohortYear = 2025) {
  return { id, name: `Uji ${id}`, nim: `99${id}`, ...place, cohortYear };
}

const GROUPS = [
  { id: "a", ...PAJAK, name: "Kelompok A", members: [member("1")] },
  { id: "b", ...PAJAK, name: "Kelompok B", members: [member("2")] },
  {
    id: "c",
    ...ALIH,
    name: "Kelompok C",
    members: [member("3", ALIH)],
  },
  { id: "d", ...ALIH, name: "Kelompok D", members: [] },
];

describe("placedByHand", () => {
  it("keeps the program studi and jalur of a student added to a group of another", () => {
    expect(placedByHand(PAJAK, ALIH)).toEqual(PAJAK);
    expect(placedByHand(PAJAK, { ...PAJAK, studyProgramId: 2 })).toEqual(PAJAK);
  });

  it("keeps nothing for a student added to a group of their own place", () => {
    expect(placedByHand(PAJAK, PAJAK)).toBeNull();
  });
});

describe("memberChoices", () => {
  it("offers the members of every other group of the draft, of any program studi or jalur, by group", () => {
    const choices = memberChoices(
      GROUPS.map((group) => ({ ...group, shownName: group.name })),
      "c",
    );

    expect(choices).toEqual([
      {
        groupName: "Kelompok A",
        students: [{ id: "1", label: "Uji 1 · 991" }],
      },
      {
        groupName: "Kelompok B",
        students: [{ id: "2", label: "Uji 2 · 992" }],
      },
    ]);
  });

  it("offers first the new students who are in no group of the draft", () => {
    const choices = memberChoices(
      GROUPS.map((group) => ({ ...group, shownName: group.name })),
      "a",
      [member("9")],
    );

    expect(choices[0]).toEqual({
      groupName: OUTSIDE_TITLE,
      students: [{ id: "9", label: "Uji 9 · 999" }],
    });
    expect(choices.map((choice) => choice.groupName)).toEqual([
      OUTSIDE_TITLE,
      "Kelompok B",
      "Kelompok C",
    ]);
  });

  it("offers the members of an old group before those who wait for a group", () => {
    const outside = [member("9"), { ...member("8"), isRegrouped: true }];

    const choices = memberChoices([], "a", outside);
    const offered = memberChoices(
      GROUPS.map((group) => ({ ...group, shownName: group.name })),
      "a",
      outside,
    );

    expect(choices).toEqual([]);
    expect(offered.slice(0, 2).map((choice) => choice.groupName)).toEqual([
      REGROUPED_TITLE,
      OUTSIDE_TITLE,
    ]);
    expect(offered[0]?.students.map((student) => student.id)).toEqual(["8"]);
  });

  it("offers students of every angkatan, as a group holds any", () => {
    const older = {
      id: "e",
      ...PAJAK,
      name: "Kelompok E",
      members: [member("5", PAJAK, 2024)],
    };
    const groups = [...GROUPS, older].map((group) => ({
      ...group,
      shownName: group.name,
    }));
    const outside = [member("8", PAJAK, 2024), member("9")];

    const toA = memberChoices(groups, "a", outside);

    expect(toA.flatMap((one) => one.students.map((s) => s.id))).toEqual([
      "8",
      "9",
      "2",
      "3",
      "5",
    ]);
  });
});
