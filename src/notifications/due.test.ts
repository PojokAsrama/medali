import { describe, expect, it } from "vitest";
import { dueAt } from "./due";

const EVENING = { at: "21:00", lastsHours: 8 };
const campus = (time: string) => new Date(`${time}:00+07:00`);

describe("dueAt", () => {
  it.each(["2026-10-12T21:00", "2026-10-12T23:59", "2026-10-13T04:59"])(
    "sends that of 12 October at %s",
    (time) => {
      expect(dueAt(EVENING, campus(time))).toEqual({
        day: "2026-10-12",
        staleAt: campus("2026-10-13T05:00"),
      });
    },
  );

  it.each(["2026-10-12T20:59", "2026-10-13T05:00", "2026-10-13T12:00"])(
    "sends nothing at %s",
    (time) => {
      expect(dueAt(EVENING, campus(time))).toBeNull();
    },
  );

  it("keeps to its own day when it does not pass midnight", () => {
    const morning = { at: "07:00", lastsHours: 17 };
    expect(dueAt(morning, campus("2026-10-12T23:59"))?.day).toBe("2026-10-12");
    expect(dueAt(morning, campus("2026-10-13T00:00"))).toBeNull();
  });
});
