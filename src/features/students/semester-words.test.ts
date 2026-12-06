import { describe, expect, it } from "vitest";
import { detailSemesterWords, rowSemesterWords } from "./semester-words";

describe("rowSemesterWords", () => {
  it("says the semester, the student's own tahap and the kelas", () => {
    expect(rowSemesterWords({ semester: 3, stage: 2 }, "2-01")).toBe(
      "Smt 3 · Penumbuhan · 2-01",
    );
    expect(rowSemesterWords({ semester: 3, stage: 1 }, "2-01")).toBe(
      "Smt 3 · Penanaman · 2-01",
    );
  });

  it("leaves out a kelas that is not kept", () => {
    expect(rowSemesterWords({ semester: 8, stage: 4 }, null)).toBe(
      "Smt 8 · Pematangan",
    );
  });

  it("says only the kelas for a student in no semester", () => {
    expect(rowSemesterWords(null, "2-01")).toBe("2-01");
    expect(rowSemesterWords(null, null)).toBe("");
  });
});

describe("detailSemesterWords", () => {
  it("says the semester, the student's own tahap and its tingkat", () => {
    expect(detailSemesterWords("active", { semester: 1, stage: 1 })).toBe(
      "Semester 1 · Tahap Penanaman (tingkat 1)",
    );
    expect(detailSemesterWords("on_leave", { semester: 6, stage: 3 })).toBe(
      "Semester 6 · Tahap Pengembangan (tingkat 3)",
    );
    expect(detailSemesterWords("active", { semester: 4, stage: 1 })).toBe(
      "Semester 4 · Tahap Penanaman (tingkat 1)",
    );
  });

  it("says a Non aktif student is not active", () => {
    expect(detailSemesterWords("inactive", null)).toBe("Tidak aktif");
  });
});
