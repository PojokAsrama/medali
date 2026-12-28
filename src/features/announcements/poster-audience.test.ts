import { describe, expect, it } from "vitest";
import { audienceWords } from "./poster-audience";

const PROGRAMS = [
  { id: 1, name: "D3 Akuntansi" },
  { id: 2, name: "D3 Pajak" },
];

describe("audienceWords", () => {
  it.each([
    ["Semua mahasiswa", [], []],
    ["Angkatan 2024, 2025", [2024, 2025], []],
    ["D3 Akuntansi, D3 Pajak", [], [2, 1]],
    ["D3 Pajak, angkatan 2025", [2025], [2]],
  ])("says '%s'", (words, cohortYears, studyProgramIds) => {
    expect(audienceWords({ cohortYears, studyProgramIds }, PROGRAMS)).toBe(
      words,
    );
  });
});
