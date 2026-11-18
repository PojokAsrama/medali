import { describe, expect, it } from "vitest";
import { shownRerata } from "./shown-rerata";

describe("shownRerata", () => {
  it.each([
    [84.96, "84,96"],
    [85, "85,00"],
    [30, "30,00"],
    [80.5, "80,50"],
  ])("writes %d with two decimals as %s", (rerata, shown) => {
    expect(shownRerata(rerata)).toBe(shown);
  });

  it("writes - for none", () => {
    expect(shownRerata(null)).toBe("-");
  });
});
