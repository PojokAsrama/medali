import { describe, expect, it } from "vitest";
import { BUILDING_HEIGHT, floorBase } from "./floor-plan";
import {
  clearnessOf,
  floorAt,
  openedAfter,
  risingFloor,
  scanAt,
  shellAt,
} from "./opening";

describe("the building as it opens", () => {
  it("starts with its shell in place and no floor shown", () => {
    expect(shellAt(0)).toEqual({ height: 0, solid: 1 });
    expect(scanAt(0)).toEqual({ done: 0, height: 0 });
    expect(floorAt(floorBase(1), 0).isShown).toBe(false);
  });

  it("ends with its shell gone and every floor standing", () => {
    const { done, height } = scanAt(1);

    expect(shellAt(1).solid).toBe(0);
    expect(done).toBe(1);
    expect(height).toBeGreaterThan(BUILDING_HEIGHT);
    expect(floorAt(floorBase(1), height).rooms).toBe(1);
  });

  it("raises the floors from the ground up", () => {
    const { height } = scanAt(0.6);

    expect(floorAt(floorBase(1), height).rooms).toBe(1);
    expect(floorAt(floorBase(8), height).isShown).toBe(false);
    expect(risingFloor(0)).toBe(1);
    expect(risingFloor(100)).toBe(8);
  });

  it("turns only the floors above the chosen one faint, once open", () => {
    expect(clearnessOf(8, 3, 1)).toBeLessThan(0.1);
    expect(clearnessOf(3, 3, 1)).toBe(1);
    expect(clearnessOf(8, 3, 0.5)).toBe(1);
  });

  it("moves both ways and stops at its end", () => {
    expect(openedAfter(0, 1, 0.24)).toBeCloseTo(0.1);
    expect(openedAfter(1, 0, 0.24)).toBeCloseTo(0.9);
    expect(openedAfter(0.99, 1, 1)).toBe(1);
    expect(openedAfter(0.01, 0, 1)).toBe(0);
  });
});
