import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import {
  type DatedRolling,
  jumpOn,
  nextRound,
  roomsMoved,
  roundFrom,
  roundStart,
  startAfterChange,
  startAtOnce,
  withRolling,
} from "./cleaning-rolling";

/** A Rabu, and the Senin before and after it. */
const TODAY = "2026-12-30";
const MONDAY = "2026-12-28";
const NEXT_MONDAY = "2027-01-04";

const DAILY = { weekday: null, backward: false, jump: 1 };
const THURSDAYS = { weekday: 4, backward: true, jump: 2 };

describe("the rounds of a dorm", () => {
  it("run from Senin to Minggu until staff set another way", () => {
    for (const day of [MONDAY, TODAY, "2027-01-03"]) {
      expect(roundStart([], day)).toBe(MONDAY);
      expect(nextRound([], day)).toBe(NEXT_MONDAY);
    }
    expect(roundFrom([], MONDAY)).toBe(MONDAY);
    expect(roundFrom([], TODAY)).toBe(NEXT_MONDAY);
  });

  it("start every day from the day after a daily one is set", () => {
    const plan = withRolling([], DAILY, TODAY);

    expect(plan.map((each) => each.startsOn)).toEqual(["2026-12-31"]);
    expect(roundStart(plan, TODAY)).toBe(MONDAY);
    expect(nextRound(plan, TODAY)).toBe("2026-12-31");
    expect(roundStart(plan, "2027-01-02")).toBe("2027-01-02");
    expect(nextRound(plan, "2027-01-02")).toBe("2027-01-03");
  });

  it("start on the weekday picked, with the moves of the old way until then", () => {
    const plan = withRolling([], { ...THURSDAYS, weekday: 2 }, TODAY);

    expect(plan.at(-1)?.startsOn).toBe("2027-01-05");
    expect(nextRound(plan, TODAY)).toBe(NEXT_MONDAY);
    expect(nextRound(plan, NEXT_MONDAY)).toBe("2027-01-05");
    expect(roundStart(plan, "2027-01-11")).toBe("2027-01-05");
    expect(nextRound(plan, "2027-01-11")).toBe("2027-01-12");
  });

  it("take the last way set, in place of one still to start", () => {
    const plan = withRolling(withRolling([], DAILY, TODAY), THURSDAYS, TODAY);

    expect(plan).toEqual([{ ...THURSDAYS, startsOn: "2026-12-31" }]);
    const later = withRolling(plan, DAILY, "2027-01-08");
    expect(later.map((each) => each.startsOn)).toEqual([
      "2026-12-31",
      "2027-01-09",
    ]);
  });
});

describe("jumpOn", () => {
  it("is 7, 5 for a multiple of 7, and never one that leaves rooms out, unless staff pick", () => {
    expect([16, 17, 20].map((rooms) => jumpOn(null, rooms))).toEqual([7, 7, 7]);
    expect([7, 14, 21].map((rooms) => jumpOn(null, rooms))).toEqual([5, 5, 5]);
    expect(jumpOn(null, 35)).toBe(3);
  });

  it("is the jump picked where it is fair, else the nearest that is", () => {
    expect(jumpOn(4, 15)).toBe(4);
    expect(jumpOn(5, 15)).toBe(4);
    expect(jumpOn(6, 15)).toBe(7);
    expect(jumpOn(2, 2)).toBe(1);
    expect(jumpOn(3, 1)).toBe(3);
  });

  it("brings a place to every room of any floor, whatever is picked", () => {
    for (let rooms = 1; rooms <= 45; rooms++) {
      for (let jump = 1; jump <= 20; jump++) {
        const used = jumpOn(jump, rooms);
        const seen = new Set(
          Array.from({ length: rooms }, (_, at) => (at * used) % rooms),
        );
        expect(seen.size).toBe(rooms);
      }
    }
  });
});

describe("roomsMoved", () => {
  it("counts each move by the way of its own day, so a change moves nothing back", () => {
    const plan: DatedRolling[] = [
      { ...DAILY, startsOn: "2026-12-31" },
      { ...THURSDAYS, startsOn: "2027-01-07" },
    ];
    const moved = (day: string) => roomsMoved(plan, MONDAY, day, 11);

    expect(moved(TODAY)).toBe(0);
    expect(moved("2026-12-31")).toBe(1);
    // The Senin in between is a day like the others.
    expect(moved("2027-01-06")).toBe(7);
    expect(moved("2027-01-07")).toBe(5);
    expect(moved("2027-01-13")).toBe(5);
    expect(moved("2027-01-14")).toBe(3);
  });

  it("goes round below the first room when it moves backward", () => {
    const plan = [{ ...DAILY, backward: true, startsOn: TODAY }];

    expect(roomsMoved(plan, MONDAY, TODAY, 4)).toBe(3);
    expect(roomsMoved(plan, MONDAY, daysAfter(TODAY, 3), 4)).toBe(0);
  });
});

describe("startAfterChange", () => {
  const change = (startsOn: string, before: DatedRolling[], to = DAILY) =>
    startAfterChange(
      startsOn,
      { before, after: withRolling(before, to, TODAY) },
      TODAY,
    );

  it("moves a start set for the next round along with it", () => {
    expect(change(NEXT_MONDAY, [])).toBe("2026-12-31");
  });

  it("keeps a start gone by, and one later than the next round", () => {
    for (const day of [MONDAY, TODAY, "2027-01-11"]) {
      expect(change(day, [])).toBe(day);
    }
  });
});

describe("startAtOnce", () => {
  it("is this round, or the next one when that is tomorrow", () => {
    expect(startAtOnce([], TODAY)).toBe(MONDAY);
    expect(startAtOnce([], "2027-01-03")).toBe(NEXT_MONDAY);
    const daily = [{ ...DAILY, startsOn: MONDAY }];
    expect(startAtOnce(daily, TODAY)).toBe("2026-12-31");
  });
});
