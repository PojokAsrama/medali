import { describe, expect, it } from "vitest";
import { clarificationSemesters } from "./clarification-semesters";

const ODD = {
  id: "00000000-0000-4000-8000-0000000000a1",
  startYear: 2026,
  term: "odd",
  startsOn: "2026-08-01",
  endsOn: "2027-01-31",
} as const;
const EVEN = {
  ...ODD,
  id: "00000000-0000-4000-8000-0000000000a2",
  term: "even",
  startsOn: "2027-02-01",
  endsOn: "2027-07-31",
} as const;

describe("clarificationSemesters", () => {
  it("gives every period its days, closed on none while no closing is stored", () => {
    expect(clarificationSemesters([ODD, EVEN], new Map())).toEqual([
      { startsOn: "2026-08-01", endsOn: "2027-01-31", closedOn: null },
      { startsOn: "2027-02-01", endsOn: "2027-07-31", closedOn: null },
    ]);
  });

  it("gives a closed period the day on campus it was closed, also past midnight on campus", () => {
    const closed = new Map([
      [ODD.id, { closedAt: new Date("2027-01-20T17:30:00Z") }],
    ]);

    expect(clarificationSemesters([ODD, EVEN], closed)).toEqual([
      { startsOn: "2026-08-01", endsOn: "2027-01-31", closedOn: "2027-01-21" },
      { startsOn: "2027-02-01", endsOn: "2027-07-31", closedOn: null },
    ]);
  });
});
