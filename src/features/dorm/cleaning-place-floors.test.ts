import { describe, expect, it } from "vitest";
import { firstRoomOptions } from "./cleaning-place-fields";
import {
  mismatchWords,
  placeFloors,
  placesToSet,
} from "./cleaning-place-floors";
import type { ListedPlace } from "./cleaning-place-list";

const startAt = (floor: number) => ({
  floor,
  firstRoomId: `r${floor}01`,
  firstRoomNumber: `${floor}01`,
  startsOn: "2026-11-30",
});

function place(id: string, floor: number | null): ListedPlace {
  const start = floor === null ? null : startAt(floor);
  return { id, dorm: "dana_rakca", name: `Tempat ${id}`, start };
}

const ROOMS = [
  { id: "r201", floor: 2, number: "201" },
  { id: "r202", floor: 2, number: "202" },
  { id: "r301", floor: 3, number: "301" },
];

describe("placeFloors", () => {
  it("has every floor with a place or a room, the lowest first, with both counted", () => {
    const places = [place("a", 8), place("b", 2), place("c", null)];

    const floors = placeFloors(places, ROOMS);

    expect(
      floors.map(({ floor, places: on, rooms }) => [floor, on.length, rooms]),
    ).toEqual([
      [2, 1, 2],
      [3, 0, 1],
      [8, 1, 0],
    ]);
  });
});

describe("mismatchWords", () => {
  const floorWith = (tempat: number, rooms: number) => ({
    floor: 8,
    places: Array.from({ length: tempat }, (_, at) => place(`${at}`, 8)),
    rooms,
  });

  it("names the floor with its places and rooms when they are not as many", () => {
    expect(mismatchWords(floorWith(16, 15))).toBe(
      "Lantai 8: 16 tempat untuk 15 kamar",
    );
    expect(mismatchWords(floorWith(0, 3))).toBe(
      "Lantai 8: 0 tempat untuk 3 kamar",
    );
  });

  it("says nothing when every room holds one", () => {
    expect(mismatchWords(floorWith(15, 15))).toBeNull();
  });
});

describe("placesToSet", () => {
  it("are the places without a floor", () => {
    expect(placesToSet([place("a", 2), place("b", null)])).toEqual([
      place("b", null),
    ]);
  });
});

describe("firstRoomOptions", () => {
  it("offers the rooms by floor", () => {
    expect(firstRoomOptions(ROOMS, startAt(2))).toEqual([
      {
        floor: 2,
        rooms: [
          { id: "r201", words: "Kamar 201" },
          { id: "r202", words: "Kamar 202" },
        ],
      },
      { floor: 3, rooms: [{ id: "r301", words: "Kamar 301" }] },
    ]);
  });

  it("offers also the room a place starts at that nobody lives in now", () => {
    const [first] = firstRoomOptions(ROOMS, startAt(1));

    expect(first).toEqual({
      floor: 1,
      rooms: [{ id: "r101", words: "Kamar 101 (tanpa penghuni)" }],
    });
  });
});
