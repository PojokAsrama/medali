import { describe, expect, it } from "vitest";
import { floorWords } from "./building-words";
import {
  FLOORS,
  floorBase,
  glassPlacesOf,
  middleOf,
  roomsOf,
  sampleRoomOf,
  sizeOf,
} from "./floor-plan";
import { FURNITURE, interiorOf } from "./furniture";

const FLOORS_WITH_ROOMS = FLOORS.filter((floor) => floor !== 1);

describe("the floors of the building", () => {
  it("has 44 rooms on floor 2 to 7, and 8 fewer on floor 8 for the laundry", () => {
    expect(roomsOf(2)).toHaveLength(44);
    expect(roomsOf(7)).toHaveLength(44);
    expect(roomsOf(8)).toHaveLength(36);
  });

  it("shows halls on floor 1, where nobody has a room", () => {
    expect(glassPlacesOf(1)).toHaveLength(6);
    expect(interiorOf(1).figures).toEqual([]);
    expect(floorWords(1)).not.toContain("kamar");
  });

  it("names the number of rooms of a floor", () => {
    expect(floorWords(8)).toContain("36 kamar");
    expect(floorWords(3)).toContain("44 kamar");
  });
});

describe("the inside of the rooms", () => {
  it.each(FLOORS_WITH_ROOMS)(
    "puts four figures in every room of floor %i, within its walls",
    (floor) => {
      const { figures } = interiorOf(floor);
      const rooms = roomsOf(floor);

      expect(figures).toHaveLength(rooms.length * 4);
      rooms.forEach((room, index) => {
        const middle = middleOf(room);
        const size = sizeOf(room);
        for (const figure of figures.slice(index * 4, index * 4 + 4)) {
          expect(Math.abs(figure.x - middle.x)).toBeLessThan(size.width / 2);
          expect(Math.abs(figure.z - middle.z)).toBeLessThan(size.depth / 2);
          expect(figure.y).toBe(floorBase(floor));
        }
      });
    },
  );

  it("puts two bunk beds of two mattresses and one wardrobe in every room", () => {
    const { boxes } = interiorOf(2);
    const rooms = roomsOf(2).length;

    expect(boxes.get("mattress")).toHaveLength(rooms * 4);
    expect(boxes.get("wardrobe")).toHaveLength(rooms);
    expect([...boxes.keys()].sort()).toEqual([...FURNITURE].sort());
  });

  it.each(FLOORS_WITH_ROOMS)("has a room to enter on floor %i", (floor) => {
    expect(roomsOf(floor)).toContain(sampleRoomOf(floor));
  });
});
