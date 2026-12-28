import { describe, expect, it } from "vitest";
import { stageOf, versionOf } from "./forming-input";

describe("stageOf", () => {
  it("reads a Tahapan from 1 for Penanaman to 4 for Pematangan", () => {
    expect(stageOf("1")).toBe(1);
    expect(stageOf("4")).toBe(4);
  });

  it.each(["0", "5", "2026", "1; drop", ""])(
    "refuses what the tab would not send: %s",
    (sent) => {
      expect(stageOf(sent)).toBeNull();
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
