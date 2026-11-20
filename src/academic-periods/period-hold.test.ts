import { describe, expect, it } from "vitest";
import { hasEnded } from "./period-hold";

describe("hasEnded", () => {
  it("is true only once the last day of the period has passed", () => {
    const period = { endsOn: "2026-01-31" };

    expect(hasEnded(period, "2026-01-30")).toBe(false);
    expect(hasEnded(period, "2026-01-31")).toBe(false);
    expect(hasEnded(period, "2026-02-01")).toBe(true);
  });
});
