import { describe, expect, it } from "vitest";
import {
  type FloorRow,
  floorRows,
  floorSeen,
  floorStart,
  readFloorRows,
  renamedPlaces,
  shuffledRows,
  startToCome,
} from "./cleaning-floor-table";
import type { ListedPlace } from "./cleaning-place-list";

/** A Rabu, and the Senin before and after it. */
const TODAY = "2026-12-30";
const MONDAY = "2026-12-28";
const NEXT_MONDAY = "2027-01-04";

const room = (number: string) => ({
  id: `r${number}`,
  floor: Number(number.charAt(0)),
  number,
});
const ROOMS = ["201", "202", "203", "301"].map(room);

function place(name: string, number: string, startsOn = MONDAY): ListedPlace {
  const { id, floor } = room(number);
  return {
    id: name.toLowerCase(),
    dorm: "cipta_bakti",
    name,
    start: { floor, firstRoomId: id, firstRoomNumber: number, startsOn },
  };
}

const PLACES = [
  place("Musala", "201"),
  place("Tangga", "202"),
  place("Teras", "203"),
  place("Dapur", "301"),
];

const floorOf = (places = PLACES) => ({ floor: 2, places, rooms: ROOMS });
const rowsOf = (places = PLACES, startsOn = MONDAY) =>
  floorRows(floorOf(places), startsOn, []);
const namesOf = (rows: FloorRow[]) =>
  rows.map((row) => `${row.room.number} ${row.name}`);
const renamed = (rows: FloorRow[], names: string[]) =>
  rows.map((row, at) => ({ ...row, name: names[at] ?? "" }));
const placeIdsOf = (names: string[], places = PLACES) =>
  readFloorRows(renamed(rowsOf(places), names), floorOf(places)).rows.map(
    (row) => row.placeId,
  );

describe("floorStart", () => {
  const start = (places: ListedPlace[], running: string[], today = TODAY) =>
    floorStart(floorOf(places), new Set(running), {
      plan: [],
      today,
      next: NEXT_MONDAY,
    });

  it("is the next round while a place of the floor holds a room", () => {
    expect(start(PLACES, ["musala"])).toBe(NEXT_MONDAY);
    expect(start(PLACES, ["dapur"])).toBe(MONDAY);
  });

  it("is this round on a floor without any, or the start set that is to come", () => {
    expect(start([], [])).toBe(MONDAY);
    expect(start([], [], "2027-01-03")).toBe(NEXT_MONDAY);
    const coming = [place("Musala", "201", "2027-01-11")];
    expect(start(coming, [])).toBe("2027-01-11");
    expect(startToCome(floorOf(PLACES), [], TODAY)).toBeNull();
  });
});

describe("floorRows", () => {
  it("has every room with students of the floor with the place it gets that day", () => {
    expect(namesOf(rowsOf())).toEqual([
      "201 Musala",
      "202 Tangga",
      "203 Teras",
    ]);
    // 7 rooms on, on a floor of three.
    expect(namesOf(rowsOf(PLACES, NEXT_MONDAY))).toEqual([
      "201 Teras",
      "202 Musala",
      "203 Tangga",
    ]);
  });

  it("puts a place that starts later in a room without one, and leaves the rest empty", () => {
    const places = [
      place("Musala", "201"),
      place("Teras", "201", "2027-01-11"),
    ];

    expect(namesOf(rowsOf(places))).toEqual([
      "201 Musala",
      "202 Teras",
      "203 ",
    ]);
  });
});

describe("readFloorRows", () => {
  const read = (names: string[], places = PLACES) =>
    readFloorRows(renamed(rowsOf(places), names), floorOf(places));

  it("may be saved once every room has a place of its own", () => {
    expect(read(["Musala", "Tangga", "Teras"])).toMatchObject({
      filled: 3,
      left: [],
      maySave: true,
    });
  });

  it("refuses a room without one, one name twice, a short one, and one of another floor", () => {
    const faults = (names: string[]) => {
      const { rows, maySave } = read(names);
      expect(maySave).toBe(false);
      return rows.map((row) => row.fault);
    };

    expect(faults(["Musala", " ", "Teras"])).toEqual([
      null,
      "Isi nama sektor kamar ini.",
      null,
    ]);
    const twice = "Nama sektor ini sudah dipakai kamar lain.";
    expect(faults(["Musala", " musala ", "Teras"])).toEqual([
      twice,
      twice,
      null,
    ]);
    expect(faults(["Musala", "WC", "Dapur"])).toEqual([
      null,
      "Nama tempat minimal 3 huruf.",
      "Nama ini sudah dipakai tempat di lantai 3.",
    ]);
  });

  it("names the places without a room when there are more than rooms", () => {
    const places = [...PLACES, place("Gudang", "201")];
    const rows = rowsOf(places);

    const reading = readFloorRows(rows, floorOf(places));

    expect(reading.left).toHaveLength(1);
    expect(reading.maySave).toBe(false);
  });

  it("takes a name the floor has as that place, also in another room", () => {
    expect(placeIdsOf(["TERAS", "Musala", "Tangga"])).toEqual([
      "teras",
      "musala",
      "tangga",
    ]);
  });

  it("renames the place of the row for a new name, and one left over when that has gone elsewhere", () => {
    expect(placeIdsOf(["Musala Baru", "Tangga", "Teras"])).toEqual([
      "musala",
      "tangga",
      "teras",
    ]);
    // Teras went to 201, so 203 renames Musala, which no row holds.
    expect(placeIdsOf(["Teras", "Tangga", "Lorong"])).toEqual([
      "teras",
      "tangga",
      "musala",
    ]);
  });

  it("makes a new place in a room that had none", () => {
    const places = PLACES.slice(0, 2);

    expect(placeIdsOf(["Musala", "Tangga", "Lorong"], places)).toEqual([
      "musala",
      "tangga",
      null,
    ]);
  });
});

describe("floorSeen", () => {
  it("changes with a place, its name, its start, or a room of the floor, and with no other floor", () => {
    const seen = floorSeen(floorOf());
    const [first, ...others] = PLACES;
    if (!first) throw new Error("There is a first place.");

    const changed = [
      others,
      [{ ...first, name: "Mushola" }, ...others],
      [place("Musala", "201", NEXT_MONDAY), ...others],
    ].map((places) => floorSeen(floorOf(places)));
    for (const other of changed) expect(other).not.toBe(seen);
    const fewer = { ...floorOf(), rooms: ROOMS.slice(1) };
    expect(floorSeen(fewer)).not.toBe(seen);
    expect(floorSeen(floorOf(PLACES.slice(0, 3)))).toBe(seen);
    expect(floorSeen(floorOf([...PLACES].reverse()))).toBe(seen);
  });
});

describe("renamedPlaces", () => {
  it("names each place that gets another name, and not one that only moves", () => {
    const rows = renamed(rowsOf(), ["Tangga", "Musala", "Lorong"]);
    const { rows: read } = readFloorRows(rows, floorOf());

    expect(renamedPlaces(read, PLACES)).toEqual([
      { from: "Teras", to: "Lorong" },
    ]);
  });
});

describe("shuffledRows", () => {
  const now = new Map([
    ["201", ["Musala"]],
    ["202", ["Tangga"]],
    ["203", ["Teras"]],
  ]);

  it("gives every room another place than it holds now, each place once", () => {
    const orders = new Set<string>();
    for (let draw = 0; draw < 100; draw++) {
      const rows = shuffledRows(rowsOf(), now);
      for (const { room: each, name } of rows) {
        expect(now.get(each.number)).not.toContain(name);
      }
      expect(rows.map((row) => row.name).sort()).toEqual([
        "Musala",
        "Tangga",
        "Teras",
      ]);
      expect(rows.every((row) => row.placeId === row.name.toLowerCase())).toBe(
        true,
      );
      orders.add(namesOf(rows).join());
    }
    expect(orders.size).toBe(2);
  });

  it("changes two rooms with each other, and leaves a floor with one as it is", () => {
    const two = rowsOf().slice(0, 2);

    expect(namesOf(shuffledRows(two, now))).toEqual([
      "201 Tangga",
      "202 Musala",
    ]);
    const one = two.slice(0, 1);
    expect(shuffledRows(one, now)).toEqual(one);
  });
});
