import { describe, expect, it } from "vitest";
import { semesterNow } from "./semester-now";

describe("semesterNow", () => {
  it("gives an Aktif student their own Semester and Tahapan, whatever pair it is", () => {
    const student = { status: "active", semester: 3, stage: 1 } as const;

    expect(semesterNow(student)).toEqual({ semester: 3, stage: 1 });
  });

  it("gives a Cuti student theirs too", () => {
    const student = { status: "on_leave", semester: 2, stage: 1 } as const;

    expect(semesterNow(student)).toEqual({ semester: 2, stage: 1 });
  });

  it("gives a Non aktif student none", () => {
    const student = { status: "inactive", semester: 3, stage: 2 } as const;

    expect(semesterNow(student)).toBeNull();
  });
});
