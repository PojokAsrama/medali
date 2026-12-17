import { describe, expect, it } from "vitest";
import { type ResidentFields, residentNote } from "./resident-note";

const ODD_2026 = { startYear: 2026, term: "odd" } as const;

const FILLED: ResidentFields = {
  entryPath: "regular",
  sex: "female",
  stage: "1",
  status: "active",
  categories: [],
};

describe("residentNote", () => {
  it("names the dorm of a Reguler student in Tahapan Penanaman", () => {
    expect(residentNote(FILLED, ODD_2026)).toBe(
      "Masuk penghuni Asrama Cipta Bakti.",
    );
    expect(residentNote({ ...FILLED, sex: "male" }, ODD_2026)).toBe(
      "Masuk penghuni Asrama Dana Rakca.",
    );
  });

  it("names Wismantara for Internasional and Pembibitan in any other Tahapan", () => {
    const later = { ...FILLED, stage: "3", entryPath: "transfer" };

    expect(
      residentNote({ ...later, categories: ["isInternational"] }, ODD_2026),
    ).toBe("Masuk penghuni Asrama Wismantara Putri.");
    expect(
      residentNote(
        { ...later, sex: "male", categories: ["isSeedling"] },
        ODD_2026,
      ),
    ).toBe("Masuk penghuni Asrama Wismantara Putra.");
  });

  it.each([
    ["in Tahapan Penumbuhan", { stage: "2" }],
    ["in Tahapan Pematangan", { stage: "4" }],
    ["on the alih program jalur", { entryPath: "transfer" }],
    ["on leave", { status: "on_leave" }],
    ["not active", { status: "inactive" }],
  ])("says a student %s is no resident", (_, change) => {
    expect(residentNote({ ...FILLED, ...change }, ODD_2026)).toBe(
      "Bukan penghuni asrama.",
    );
  });

  it("follows the rule while no academic period runs: no Reguler student is a resident", () => {
    expect(residentNote(FILLED, null)).toBe("Bukan penghuni asrama.");
    expect(residentNote({ ...FILLED, categories: ["isSeedling"] }, null)).toBe(
      "Masuk penghuni Asrama Wismantara Putri.",
    );
  });

  it.each([
    ["jalur", { entryPath: "" }],
    ["jenis kelamin", { sex: "" }],
    ["Tahapan", { stage: "" }],
    ["status", { status: "" }],
  ])("says nothing while the %s is not filled", (_, change) => {
    expect(residentNote({ ...FILLED, ...change }, ODD_2026)).toBeNull();
  });
});
