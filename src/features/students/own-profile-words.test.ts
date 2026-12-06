// Sample NIMs of this file: 9900002300 to 9900002399. None is added to
// the database.
import { describe, expect, it } from "vitest";
import { ownProfileLine } from "./own-profile-words";

const STUDENT = { nim: "9900002301", studyProgram: "D-IV Akuntansi" };

describe("ownProfileLine", () => {
  it("says the NIM, the program studi, the semester and the student's own tahap in small letters", () => {
    const active = { ...STUDENT, status: "active" } as const;

    expect(ownProfileLine(active, { semester: 3, stage: 2 })).toBe(
      "9900002301 · D-IV Akuntansi · Semester 3, tahap penumbuhan",
    );
    expect(ownProfileLine(active, { semester: 3, stage: 1 })).toBe(
      "9900002301 · D-IV Akuntansi · Semester 3, tahap penanaman",
    );
    expect(ownProfileLine(active, { semester: 8, stage: 4 })).toBe(
      "9900002301 · D-IV Akuntansi · Semester 8, tahap pematangan",
    );
  });

  it("says a student on Cuti is not active, whatever their semester", () => {
    const third = { semester: 3, stage: 2 };
    expect(ownProfileLine({ ...STUDENT, status: "on_leave" }, third)).toBe(
      "9900002301 · D-IV Akuntansi · Tidak aktif",
    );
  });

  it("says a Non aktif student is not active", () => {
    expect(ownProfileLine({ ...STUDENT, status: "inactive" }, null)).toBe(
      "9900002301 · D-IV Akuntansi · Tidak aktif",
    );
  });
});
