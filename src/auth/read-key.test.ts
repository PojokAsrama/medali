import { describe, expect, it } from "vitest";
import { holdsKey } from "./read-key";

const KEY = "made-up-key-for-the-checks-0123456789";

describe("the key of an app outside MEDALI", () => {
  it("lets in a request that holds it", () => {
    expect(holdsKey(`Bearer ${KEY}`, KEY)).toBe(true);
  });

  it.each([
    ["no header", null],
    ["an empty header", ""],
    ["no key after Bearer", "Bearer "],
    ["another key", "Bearer another-key"],
    ["the key with more after it", `Bearer ${KEY}0`],
    ["only the start of the key", `Bearer ${KEY.slice(0, -1)}`],
    ["the key without Bearer", KEY],
  ])("refuses %s", (_, sent) => {
    expect(holdsKey(sent, KEY)).toBe(false);
  });

  it("refuses everything while no key is set", () => {
    expect(holdsKey(`Bearer ${KEY}`, null)).toBe(false);
    expect(holdsKey("Bearer null", null)).toBe(false);
  });
});
