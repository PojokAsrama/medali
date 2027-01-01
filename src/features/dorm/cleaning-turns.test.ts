import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import { type TurnPlace, turnsOfRound } from "./cleaning-turns";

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
  const turns = turnsOfRound(places, rooms, monday, { kept });
  return places.map((each) => turns.get(each.id)?.number);
}

const FULL = [
  place("a", "801"),
  place("b", "803"),
  place("c", "804"),
  place("d", "805"),
];

/** The rooms 801, 802 and on of a floor with this many. */
function roomsOf(count: number) {
  return Array.from({ length: count }, (_, at) => room(String(801 + at)));
}

/** One place for each of those rooms, starting there. */
function floorOf(count: number): [TurnPlace, ...TurnPlace[]] {
  const [first, ...others] = roomsOf(count).map(({ number }) =>
    place(`p${number}`, number),
  );
  if (!first) throw new Error("A floor has at least one room.");
  return [first, ...others];
}

describe("turnsOfRound", () => {
  it("starts each place at its first room, and moves it on every Senin, going round", () => {
    expect(roomsIn(FULL, 0)).toEqual(["801", "803", "804", "805"]);
    expect(roomsIn(FULL, 1)).toEqual(["805", "801", "803", "804"]);
    expect(roomsIn(FULL, 3)).toEqual(["803", "804", "805", "801"]);
    expect(roomsIn(FULL, 4)).toEqual(roomsIn(FULL, 0));
  });

  it("moves a place 7 rooms on, or 5 on a floor whose rooms are a multiple of 7", () => {
    const [first] = floorOf(16);

    expect(roomsIn([first], 1, roomsOf(16))).toEqual(["808"]);
    expect(roomsIn([first], 2, roomsOf(16))).toEqual(["815"]);
    expect(roomsIn([first], 3, roomsOf(16))).toEqual(["806"]);
    expect(roomsIn([first], 1, roomsOf(14))).toEqual(["806"]);
  });

  it("gives every room every place of its floor once in as many weeks as it has rooms", () => {
    for (let count = 1; count <= 45; count++) {
      const places = floorOf(count);
      const held = new Map<string, Set<number>>();
      for (let week = 0; week < count; week++) {
        roomsIn(places, week, roomsOf(count)).forEach((number, at) => {
          const had = held.get(number ?? "") ?? new Set<number>();
          held.set(number ?? "", had.add(at));
        });
      }
      expect(held.size).toBe(count);
      for (const had of held.values()) expect(had.size).toBe(count);
    }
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
      "805",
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

  it("keeps a place in its room this week when its new start is next Senin, then starts it there", () => {
    const moved = [
      place("a", "804", daysAfter(MONDAY, 14)),
      place("b", "801", daysAfter(MONDAY, 14)),
    ];
    const kept = new Map([["a", "r803"]]);

    expect(roomsIn(moved, 1, ROOMS, kept)).toEqual(["803", undefined]);
    expect(roomsIn(moved, 2)).toEqual(["804", "801"]);
  });

  it("goes on from the same rooms when staff change how the places move", () => {
    const plan = [
      {
        weekday: null,
        backward: true,
        jump: 1,
        startsOn: daysAfter(MONDAY, 9),
      },
    ];
    const on = (days: number) => {
      const day = daysAfter(MONDAY, days);
      const turns = turnsOfRound(FULL, ROOMS, day, { plan });
      return FULL.map((each) => turns.get(each.id)?.number);
    };

    expect(on(8)).toEqual(["805", "801", "803", "804"]);
    expect(on(9)).toEqual(["804", "805", "801", "803"]);
    expect(on(10)).toEqual(["803", "804", "805", "801"]);
  });

  it("starts a place whose day is not one the places move on at the next move", () => {
    const [first] = [place("a", "803", daysAfter(MONDAY, 2))];
    if (!first) throw new Error("There is one place.");

    expect(roomsIn([first], 0)).toEqual([undefined]);
    expect(roomsIn([first], 1)).toEqual(["803"]);
    expect(roomsIn([first], 2)).toEqual(["801"]);
  });

  it("keeps a place in the room it was in until its start comes, also without a duty this round", () => {
    const waiting = [
      { ...place("a", "801", daysAfter(MONDAY, 7)), heldRoomId: "r804" },
    ];

    expect(roomsIn(waiting, 0)).toEqual(["804"]);
    expect(roomsIn(waiting, 1)).toEqual(["801"]);
  });

  it("takes the held room when the one of today emptied, and a free room when both did", () => {
    const later = daysAfter(MONDAY, 7);
    const waiting = [
      place("a", "803"),
      { ...place("b", "801", later), heldRoomId: "r804" },
    ];
    const kept = new Map([["b", "r805"]]);
    const without = (...numbers: string[]) =>
      ROOMS.filter((each) => !numbers.includes(each.number));

    expect(roomsIn(waiting, 0, without("805"), kept)).toEqual(["803", "804"]);
    expect(roomsIn(waiting, 0, without("804", "805"), kept)).toEqual([
      "803",
      "801",
    ]);
  });

  it("gives a place moved from another floor a free room until its start", () => {
    const moved = [
      place("a", "801"),
      { ...place("b", "803", daysAfter(MONDAY, 7)), heldRoomId: "r701" },
    ];

    expect(roomsIn(moved, 0)).toEqual(["801", "803"]);
  });

  it("gives nothing in a dorm without rooms with students", () => {
    expect(turnsOfRound(FULL, [], MONDAY).size).toBe(0);
  });
});
