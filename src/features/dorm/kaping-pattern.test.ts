import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import {
  isInCharge,
  type Membership,
  membershipOn,
  patternTeam,
} from "./kaping-pattern";

describe("patternTeam", () => {
  it("gives Senin to Jumat the teams A to E", () => {
    const week = [0, 1, 2, 3, 4].map((at) =>
      patternTeam(daysAfter("2027-01-04", at)),
    );

    expect(week).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("turns the weekends from Sabtu, 2 Jan 2027, and starts again after five", () => {
    const weekends = [0, 1, 2, 3, 4, 5].map((week) => {
      const saturday = daysAfter("2027-01-02", week * 7);
      return patternTeam(saturday) + patternTeam(daysAfter(saturday, 1));
    });

    expect(weekends).toEqual(["ab", "cd", "ae", "bc", "de", "ab"]);
  });

  it("counts back before that day too", () => {
    expect(patternTeam("2026-12-26")).toBe("d");
    expect(patternTeam("2026-12-27")).toBe("e");
  });

  it("has nobody in charge two days on end", () => {
    for (let at = 0; at < 70; at += 1) {
      const day = daysAfter("2027-01-02", at);
      expect(patternTeam(day)).not.toBe(patternTeam(daysAfter(day, 1)));
    }
  });
});

describe("the team of a Kaping", () => {
  const memberships: Membership[] = [
    { startsOn: "2027-01-04", group: "a", weekdays: [] },
    { startsOn: "2027-01-11", group: "ki", weekdays: [1, 3] },
    { startsOn: "2027-01-18", group: null, weekdays: [] },
  ];

  it("is that of the latest start on or before the day", () => {
    expect(membershipOn(memberships, "2027-01-03")).toBeNull();
    expect(membershipOn(memberships, "2027-01-10")?.group).toBe("a");
    expect(membershipOn(memberships, "2027-01-11")?.group).toBe("ki");
  });

  it("is in charge with the team, as KI on own days, and never without one", () => {
    expect(isInCharge(memberships, "2027-01-04", "a")).toBe(true);
    expect(isInCharge(memberships, "2027-01-04", "b")).toBe(false);
    expect(isInCharge(memberships, "2027-01-13", "c")).toBe(true);
    expect(isInCharge(memberships, "2027-01-12", "a")).toBe(false);
    expect(isInCharge(memberships, "2027-01-18", "a")).toBe(false);
  });
});
