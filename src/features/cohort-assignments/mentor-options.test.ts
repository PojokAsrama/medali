import { describe, expect, it } from "vitest";
import { mentorOptions, type PoolMentor } from "./mentor-options";

function mentor(
  id: string,
  name: string,
  unit: string | null,
  title: string | null = null,
  heldCohortYears: number[] = [],
): PoolMentor {
  return {
    id,
    name,
    unit,
    title,
    hasMentorRole: true,
    leftAsInactive: false,
    isPromised: false,
    heldCohortYears,
  };
}

const POOL = [
  mentor("a", "Adi Contoh", "Jurusan Akuntansi", "M.Ak."),
  mentor("b", "Budi Contoh", "Jurusan Pajak"),
  mentor("c", "Citra Contoh", null),
];

describe("mentorOptions", () => {
  it("lists the mentors of the same jurusan first and marked, each with gelar and unit", () => {
    expect(mentorOptions(POOL, "D3 Pajak", null, [])).toEqual([
      { id: "b", label: "Budi Contoh · Jurusan Pajak ✓" },
      { id: "a", label: "Adi Contoh, M.Ak. · Jurusan Akuntansi" },
      { id: "c", label: "Citra Contoh · -" },
    ]);
  });

  it("says how many groups a mentor holds, in force of any angkatan and in this draft", () => {
    const pool = [
      mentor("a", "Adi Contoh", "Jurusan Akuntansi", null, [2025]),
      mentor("b", "Budi Contoh", "Jurusan Pajak", null, [2024, 2026]),
      mentor("c", "Citra Contoh", null),
    ];

    expect(mentorOptions(pool, "D3 Pajak", null, ["b", "a", "b"])).toEqual([
      { id: "b", label: "Budi Contoh · Jurusan Pajak · 4 kelompok ✓" },
      { id: "a", label: "Adi Contoh · Jurusan Akuntansi · 2 kelompok" },
      { id: "c", label: "Citra Contoh · -" },
    ]);
  });

  it("adds nothing for a chosen mentor who is among the choices", () => {
    const chosen = { id: "a", name: "Adi Contoh", title: "M.Ak." };

    expect(mentorOptions(POOL, "D3 Pajak", chosen, [])).toHaveLength(3);
  });

  it("keeps a chosen mentor who may not be chosen any more, said so, at the end", () => {
    const chosen = { id: "z", name: "Zaki Contoh", title: "S.E." };

    const options = mentorOptions(POOL, "D3 Pajak", chosen, []);

    expect(options).toHaveLength(4);
    expect(options.at(-1)).toEqual({
      id: "z",
      label: "Zaki Contoh, S.E. (tidak bisa dipilih lagi)",
    });
  });
});
