import { describe, expect, it } from "vitest";
import {
  type ChosenPlace,
  fittingGroups,
  fullGroupWarning,
  groupChoiceWords,
  groupHint,
  keptGroupId,
} from "./group-choice-words";
import type { GroupChoice } from "./mentor-group-choices";

function group(id: string, parts: Partial<GroupChoice> = {}): GroupChoice {
  return {
    id,
    studyProgramId: 3,
    stage: 1,
    entryPath: "regular",
    number: 1,
    programCode: "D3PJK",
    name: null,
    mentorName: "Pengasuh Contoh",
    members: 28,
    ...parts,
  };
}

const CHOSEN: ChosenPlace = {
  stage: "1",
  studyProgramId: "3",
  entryPath: "regular",
};

describe("fittingGroups", () => {
  it("keeps the groups of the Tahapan, program studi and jalur chosen", () => {
    const groups = [
      group("fits"),
      group("other-stage", { stage: 2 }),
      group("other-program", { studyProgramId: 4 }),
      group("other-path", { entryPath: "transfer" }),
      group("fits-too", { number: 2 }),
    ];

    const fitting = fittingGroups(groups, CHOSEN);

    expect(fitting.map((one) => one.id)).toEqual(["fits", "fits-too"]);
  });

  it("gives none while no Tahapan is chosen", () => {
    const none = fittingGroups([group("a")], { ...CHOSEN, stage: "" });

    expect(none).toEqual([]);
  });
});

describe("keptGroupId", () => {
  it("keeps a chosen group that still fits", () => {
    expect(keptGroupId("a", [group("a"), group("b")])).toBe("a");
  });

  it("clears a group that no longer fits, the saved one too", () => {
    expect(keptGroupId("a", [group("b")])).toBe("");
    expect(keptGroupId("a", [])).toBe("");
  });

  it("stays on no group", () => {
    expect(keptGroupId("", [group("a")])).toBe("");
  });
});

describe("groupChoiceWords", () => {
  it("names the code, the mentor and how many Aktif members", () => {
    expect(groupChoiceWords(group("a"))).toBe(
      "KP T1-D3PJK-01 · Pengasuh Contoh · 28 anggota",
    );
  });

  it("writes a dash for a group without a mentor", () => {
    const words = groupChoiceWords(group("a", { mentorName: null }));

    expect(words).toBe("KP T1-D3PJK-01 · - · 28 anggota");
  });
});

describe("groupHint", () => {
  it("explains the choice while groups are offered", () => {
    expect(groupHint([group("a")], CHOSEN, "D3 Pajak")).toBe(
      "Pilih kelompok yang sudah ada untuk tahapan, prodi, dan jalur ini, atau biarkan kosong untuk diatur lewat Pengasuh > Penetapan angkatan baru.",
    );
  });

  it("says where groups are formed when there is none, naming what was chosen", () => {
    expect(groupHint([], CHOSEN, "D3 Pajak")).toBe(
      "Belum ada kelompok untuk tahap Penanaman D3 Pajak reguler. Kelompok dibentuk lewat Pengasuh > Penetapan angkatan baru.",
    );
    const transfer = { ...CHOSEN, entryPath: "transfer" };
    expect(groupHint([], transfer, "D4 Akuntansi")).toBe(
      "Belum ada kelompok untuk tahap Penanaman D4 Akuntansi alih program. Kelompok dibentuk lewat Pengasuh > Penetapan angkatan baru.",
    );
  });

  it("asks for a Tahapan first while none is chosen", () => {
    expect(groupHint([], { ...CHOSEN, stage: "" }, "D3 Pajak")).toBe(
      "Pilih tahapan dulu untuk melihat kelompok yang bisa dipilih.",
    );
  });
});

describe("fullGroupWarning", () => {
  const NOT_IN_A_GROUP = "";

  it("warns for a chosen group that holds 35 Aktif members, and says saving is still possible", () => {
    const full = group("full", { members: 35 });

    expect(fullGroupWarning(full, NOT_IN_A_GROUP)).toBe(
      "Kelompok ini sudah berisi 35 anggota aktif, dari biasanya paling banyak 35. Data tetap bisa disimpan, atau pilih kelompok lain.",
    );
  });

  it("warns for a group that holds more than 35, naming how many", () => {
    const over = group("over", { members: 38 });

    expect(fullGroupWarning(over, "another")).toContain("38 anggota aktif");
  });

  it("says nothing for a group that holds 34", () => {
    const withRoom = group("room", { members: 34 });

    expect(fullGroupWarning(withRoom, NOT_IN_A_GROUP)).toBeNull();
  });

  it("says nothing for the full group the student is already in", () => {
    const full = group("full", { members: 36 });

    expect(fullGroupWarning(full, "full")).toBeNull();
  });

  it("says nothing while no group is chosen", () => {
    expect(fullGroupWarning(undefined, NOT_IN_A_GROUP)).toBeNull();
    expect(fullGroupWarning(undefined, "full")).toBeNull();
  });
});
