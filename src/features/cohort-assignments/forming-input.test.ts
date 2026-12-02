import { describe, expect, it } from "vitest";
import { cohortYearOf, versionOf } from "./forming-input";

describe("cohortYearOf", () => {
  it("reads an angkatan of four digits", () => {
    expect(cohortYearOf("2026")).toBe(2026);
  });

  it.each(["26", "2026; drop", ""])(
    "refuses what the tab would not send: %s",
    (sent) => {
      expect(cohortYearOf(sent)).toBeNull();
    },
  );
});

describe("versionOf", () => {
  it("reads a version from 0", () => {
    expect(versionOf("0")).toBe(0);
    expect(versionOf("3")).toBe(3);
  });

  it.each(["", "-1", "1234567890"])(
    "refuses what the tab would not send: %s",
    (sent) => {
      expect(versionOf(sent)).toBeNull();
    },
  );
});
