import { describe, expect, it } from "vitest";
import {
  checkDraft,
  checkOfGroups,
  checkWords,
  type GroupToCheck,
  READY_WORDS,
  whatHoldsBack,
} from "./draft-check";

function group(mentorId: string | null, members = 30) {
  return { mentorId, members };
}

const EVERYONE_PLACED = { outsideDraft: 0, inWrongGroup: 0, inOtherCohort: 0 };

/** The check of groups whose students are all placed rightly. */
function check(groups: GroupToCheck[]) {
  return checkDraft(groups, EVERYONE_PLACED);
}

const NOTHING_FOUND = {
  withoutMentor: 0,
  withoutMembers: 0,
  studentsOutside: 0,
  membersInWrongGroup: 0,
  membersInOtherCohort: 0,
};

describe("checkDraft", () => {
  it("passes groups that each have a mentor of their own", () => {
    expect(check([group("ani"), group("budi")])).toEqual({
      ...NOTHING_FOUND,
      isComplete: true,
    });
  });

  it("counts the groups without a mentor, and holds the penetapan back", () => {
    const found = check([group(null), group("ani"), group(null)]);

    expect(found.withoutMentor).toBe(2);
    expect(found.isComplete).toBe(false);
  });

  it("passes one mentor chosen for several groups", () => {
    const found = check([
      group("ani"),
      group("ani"),
      group("ani"),
      group("budi"),
    ]);

    expect(found).toEqual({ ...NOTHING_FOUND, isComplete: true });
  });

  it("counts the groups without a member, and holds the penetapan back", () => {
    const found = check([group("ani", 0), group("budi"), group("candra", 0)]);

    expect(found.withoutMembers).toBe(2);
    expect(found.isComplete).toBe(false);
  });

  it("holds the penetapan back for waiting students who are in no group", () => {
    const found = checkDraft([group("ani")], {
      outsideDraft: 1,
      inWrongGroup: 0,
      inOtherCohort: 0,
    });

    expect(found.studentsOutside).toBe(1);
    expect(found.isComplete).toBe(false);
  });

  it("holds the penetapan back for members of another program studi or jalur than their group", () => {
    const found = checkDraft([group("ani")], {
      outsideDraft: 0,
      inWrongGroup: 2,
      inOtherCohort: 0,
    });

    expect(found.membersInWrongGroup).toBe(2);
    expect(found.isComplete).toBe(false);
  });

  it("holds the penetapan back for members of another angkatan than their group", () => {
    const found = checkDraft([group("ani")], {
      outsideDraft: 0,
      inWrongGroup: 0,
      inOtherCohort: 1,
    });

    expect(found.membersInOtherCohort).toBe(1);
    expect(found.isComplete).toBe(false);
    expect(whatHoldsBack(found)).toBe(
      "Draf belum bisa diajukan atau ditetapkan. 1 mahasiswa pada draf berbeda angkatan dengan kelompoknya. Pindahkan ke kelompok angkatannya, atau unggah berkas kelompok lagi.",
    );
  });

  it("passes groups of any size", () => {
    const found = check([group("ani", 1), group("budi", 60), group("candra")]);

    expect(found).toEqual({ ...NOTHING_FOUND, isComplete: true });
  });

  it("holds back a penetapan that has no group", () => {
    expect(check([])).toEqual({ ...NOTHING_FOUND, isComplete: false });
  });
});

describe("checkOfGroups", () => {
  const stored = {
    studyProgramId: 1,
    entryPath: "regular" as const,
    cohortYear: 2025,
    mentor: { id: "ani" },
    members: [{ id: "s1" }],
  };
  const s1 = {
    id: "s1",
    studyProgramId: 1,
    entryPath: "regular" as const,
    cohortYear: 2025,
  };

  it("passes a stored group whose member waits in its program studi and jalur", () => {
    expect(checkOfGroups([stored], [s1]).isComplete).toBe(true);
  });

  it("finds the waiting student outside the draft and the member of another program studi", () => {
    const found = checkOfGroups(
      [stored],
      [
        { ...s1, studyProgramId: 2 },
        { ...s1, id: "s2" },
      ],
    );

    expect(found).toMatchObject({
      studentsOutside: 1,
      membersInWrongGroup: 1,
      isComplete: false,
    });
  });
});

describe("whatHoldsBack", () => {
  it("is null for a draft that may be submitted and fixed, also with a small group", () => {
    expect(whatHoldsBack(check([group("ani", 17)]))).toBe(null);
  });

  it("says what holds the penetapan back", () => {
    const found = check([group(null, 17), group("ani"), group("ani")]);

    expect(whatHoldsBack(found)).toBe(
      "Draf belum bisa diajukan atau ditetapkan. 1 kelompok belum punya pengasuh.",
    );
  });

  it("says how many groups are empty and how many students are left out or misplaced, and what to do", () => {
    const found = checkDraft([group("ani", 0), group("budi")], {
      outsideDraft: 1,
      inWrongGroup: 2,
      inOtherCohort: 0,
    });

    expect(whatHoldsBack(found)).toBe(
      'Draf belum bisa diajukan atau ditetapkan. 1 kelompok tidak punya anggota. Isi lewat "Tambah anggota", atau hapus kelompok itu. 1 mahasiswa tahapan ini belum masuk kelompok mana pun pada draf. Tambahkan lewat "Tambah anggota", atau unggah berkas kelompok lagi. 2 mahasiswa pada draf sudah berganti program studi atau jalur. Pindahkan ke kelompok yang sesuai, atau unggah berkas kelompok lagi.',
    );
  });
});

describe("checkWords", () => {
  it("says the draft is ready when every group has a mentor, one mentor for several groups too", () => {
    const found = check([group("ani"), group("ani"), group("budi")]);

    expect(checkWords(found)).toEqual([READY_WORDS]);
    expect(READY_WORDS).toBe(
      "Semua kelompok sudah punya pengasuh dan siap ditetapkan.",
    );
  });

  it("names the groups without a mentor, and not that it is ready", () => {
    const found = check([group(null), group("ani"), group("ani")]);

    expect(checkWords(found)).toEqual(["1 kelompok belum punya pengasuh."]);
  });

  it("names the students left out of the draft, and not that it is ready", () => {
    const found = checkDraft([group("ani")], {
      outsideDraft: 1,
      inWrongGroup: 0,
      inOtherCohort: 0,
    });

    expect(checkWords(found)).toEqual([
      '1 mahasiswa tahapan ini belum masuk kelompok mana pun pada draf. Tambahkan lewat "Tambah anggota", atau unggah berkas kelompok lagi.',
    ]);
  });

  it("names the mentors who can no longer be chosen as Tetapkan does, and not that it is ready", () => {
    const found = check([group("ani"), group("budi")]);

    expect(checkWords(found, 1)).toEqual([
      "1 pengasuh pada draf tidak bisa dipilih lagi untuk tahapan ini. Pilih pengasuh lain untuk kelompoknya, lalu tetapkan lagi.",
    ]);
  });

  it("says nothing of the size of a group", () => {
    const found = check([group("ani", 17), group("budi", 40)]);

    expect(checkWords(found)).toEqual([READY_WORDS]);
  });
});
