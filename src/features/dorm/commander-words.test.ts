import { describe, expect, it } from "vitest";
import { commanderWords, dormsOfCommanders } from "./commander-words";

const floor = (
  dorm: "cipta_bakti" | "dana_rakca",
  n: number,
  room: string | null,
) => ({
  floor: { dorm, floor: n },
  room,
  rooms: room === null ? [] : [room],
});

describe("commanderWords", () => {
  it("names the floor and its commander room", () => {
    expect(commanderWords(floor("cipta_bakti", 2, "213"))).toBe(
      "Lantai 2 · Kamar 213",
    );
  });

  it("puts a dash for a floor with no room with residents", () => {
    expect(commanderWords(floor("dana_rakca", 5, null))).toBe("Lantai 5 · –");
  });
});

describe("dormsOfCommanders", () => {
  it("groups the floors by dorm, Cipta Bakti first, then Dana Rakca", () => {
    const floors = [
      floor("dana_rakca", 2, "235"),
      floor("cipta_bakti", 2, "212"),
      floor("dana_rakca", 3, "334"),
    ];

    const dorms = dormsOfCommanders(floors);

    expect(dorms.map(({ name }) => name)).toEqual([
      "Cipta Bakti",
      "Dana Rakca",
    ]);
    expect(dorms[1]?.floors.map(({ room }) => room)).toEqual(["235", "334"]);
  });
});
