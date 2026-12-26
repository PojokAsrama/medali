import { describe, expect, it } from "vitest";
import { limitPerMinute } from "./bam-read-limit";

const START = new Date("2027-01-11T02:00:30Z");

function secondsLater(seconds: number): Date {
  return new Date(START.getTime() + seconds * 1000);
}

describe("a limit per minute", () => {
  it("lets through as many as it holds, and no more until the minute is over", () => {
    const isWithin = limitPerMinute(2);

    expect(isWithin(START)).toBe(true);
    expect(isWithin(secondsLater(20))).toBe(true);
    expect(isWithin(secondsLater(40))).toBe(false);
    expect(isWithin(secondsLater(59))).toBe(false);
    expect(isWithin(secondsLater(60))).toBe(true);
  });
});
