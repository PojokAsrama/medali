import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import { type TurnPlace, turnsOfWeek } from "./cleaning-turns";

/** A Senin. */
const MONDAY = "2026-11-30";

const room = (number: string) => ({
  id: `r${number}`,
  floor: Number(number.charAt(0)),
  number,
});

const ROOMS = ["801", "803", "804", "805"].map(room);

function place(
  id: string,
  firstRoom: string | null,
  startsOn = MONDAY,
): TurnPlace {
  const firstRoomId = firstRoom === null ? null : `r${firstRoom}`;
  return { id, start: { floor: 8, firstRoomId, startsOn } };
}

/** The room numbers the places are in, some weeks after week 1. */
function roomsIn(
  places: TurnPlace[],
  weeks: number,
  rooms = ROOMS,
  kept = new Map<string, string>(),
): (string | undefined)[] {
  const monday = daysAfter(MONDAY, weeks * 7);
  const turns = turnsOfWeek(places, rooms, monday, kept);
  return places.map((each) => turns.get(each.id)?.number);
}

const FULL = [
  place("a", "801"),
  place("b", "803"),
  place("c", "804"),
  place("d", "805"),
];

describe("turnsOfWeek", () => {
  it("starts each place at its first room, and moves it one room on every Senin, going round", () => {
    expect(roomsIn(FULL, 0)).toEqual(["801", "803", "804", "805"]);
    expect(roomsIn(FULL, 1)).toEqual(["803", "804", "805", "801"]);
    expect(roomsIn(FULL, 3)).toEqual(["805", "801", "803", "804"]);
    expect(roomsIn(FULL, 4)).toEqual(roomsIn(FULL, 0));
  });

  it("gives every room one place each week while the two are as many, also with starts in other weeks", () => {
    const mixed = [
      place("a", "801"),
      place("b", "803", daysAfter(MONDAY, 7)),
      place("c", "801", daysAfter(MONDAY, 14)),
      place("d", null),
    ];
    for (let weeks = 2; weeks < 12; weeks++) {
      expect(roomsIn(mixed, weeks).sort()).toEqual(
        ROOMS.map((each) => each.number),
      );
    }
  });

  it("leaves out a place whose week 1 is still to come, and one without a floor", () => {
    const places = [
      place("a", "801", daysAfter(MONDAY, 7)),
      { id: "b", start: null },
    ];

    expect(roomsIn(places, 0)).toEqual([undefined, undefined]);
    expect(roomsIn(places, 1)).toEqual(["801", undefined]);
  });

  it("puts a place whose first room has no students on a room without a place, another one each week", () => {
    const places = [place("a", "801"), place("b", "899"), place("c", null)];
    const weeks = [0, 1, 2, 3].map((week) => roomsIn(places, week));

    for (const week of weeks) {
      expect(new Set(week).size).toBe(3);
      expect(week).not.toContain(undefined);
    }
    for (const at of [0, 1, 2]) {
      expect(new Set(weeks.map((week) => week[at])).size).toBe(4);
    }
  });

  it("gives a room a second place only when there are more places than rooms", () => {
    const places = [...FULL, place("e", "801"), place("f", null)];

    for (const weeks of [0, 1, 2]) {
      const numbers = roomsIn(places, weeks);
      expect(new Set(numbers).size).toBe(4);
      expect(numbers.slice(0, 4)).toEqual(roomsIn(FULL, weeks));
      expect(new Set(numbers.slice(4)).size).toBe(2);
    }
  });

  it("keeps each floor to its own places and rooms", () => {
    const below: TurnPlace = {
      id: "x",
      start: { floor: 2, firstRoomId: "r201", startsOn: MONDAY },
    };
    const rooms = [room("201"), ...ROOMS];

    expect(roomsIn([below, place("a", "801")], 1, rooms)).toEqual([
      "201",
      "803",
    ]);
    expect(roomsIn([below], 1)).toEqual([undefined]);
  });

  it("keeps a place in the room it has this week when the rooms change, and moves only the one whose room emptied", () => {
    const kept = new Map([
      ["a", "r803"],
      ["b", "r804"],
      ["c", "r805"],
      ["d", "r801"],
    ]);
    const fewer = ROOMS.filter((each) => each.number !== "804");

    expect(roomsIn(FULL, 1, [...ROOMS, room("806")], kept)).toEqual([
      "803",
      "804",
      "805",
      "801",
    ]);
    const after = roomsIn(FULL, 1, fewer, kept);
    expect([after[0], after[2], after[3]]).toEqual(["803", "805", "801"]);
    expect(fewer.map((each) => each.number)).toContain(after[1]);
  });

  it("gives nothing in a dorm without rooms with students", () => {
    expect(turnsOfWeek(FULL, [], MONDAY).size).toBe(0);
  });
});
