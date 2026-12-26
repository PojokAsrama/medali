import { describe, expect, it } from "vitest";
import { dayPartsOf } from "./activity-day-parts";

const starts = (hours: string[]) =>
  dayPartsOf(hours, (hour) => hour).map(({ title, items }) => [title, items]);

describe("dayPartsOf", () => {
  it("puts an activity under Pagi before 11.00, Siang before 15.00, and Sore dan malam from then", () => {
    expect(
      starts(["00:00", "10:59", "11:00", "14:59", "15:00", "23:59"]),
    ).toEqual([
      ["Pagi", ["00:00", "10:59"]],
      ["Siang", ["11:00", "14:59"]],
      ["Sore dan malam", ["15:00", "23:59"]],
    ]);
  });

  it("leaves out a part without an activity", () => {
    expect(starts(["05:00", "19:00"])).toEqual([
      ["Pagi", ["05:00"]],
      ["Sore dan malam", ["19:00"]],
    ]);
    expect(starts([])).toEqual([]);
  });
});
