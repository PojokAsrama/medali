import { describe, expect, it } from "vitest";
import {
  exampleOf,
  rollingWords,
  unfairFloors,
} from "./cleaning-rolling-words";

const MONDAY = "2026-12-28";
const room = (number: string) => ({
  id: `r${number}`,
  floor: Number(number.charAt(0)),
  number,
});
const ROOMS = ["101", "201", "202", "203"].map(room);

describe("rollingWords", () => {
  it("says when, which way and how many rooms", () => {
    expect(rollingWords({ weekday: 1, backward: false, jump: null })).toBe(
      "Pindah setiap Senin, maju 7 kamar, atau 5 kalau jumlah kamarnya kelipatan 7",
    );
    expect(rollingWords({ weekday: null, backward: true, jump: 2 })).toBe(
      "Pindah setiap hari, mundur 2 kamar",
    );
  });
});

describe("unfairFloors", () => {
  it("names the floors where the jump picked is not used, and none for the usual one", () => {
    expect(unfairFloors(3, ROOMS)).toEqual(["lantai 2 (3 kamar) memakai 2"]);
    expect(unfairFloors(2, ROOMS)).toEqual([]);
    expect(unfairFloors(null, ROOMS)).toEqual([]);
  });
});

describe("exampleOf", () => {
  const places = ["201", "202", "203"].map((number) => ({
    id: number,
    name: `Sektor ${number}`,
    start: { floor: 2, firstRoomId: `r${number}`, startsOn: MONDAY },
  }));

  it("follows the first room of the floor with the most rooms for four rounds", () => {
    const plan = [
      { weekday: null, backward: false, jump: 1, startsOn: "2026-12-31" },
    ];

    const lower = {
      id: "101",
      name: "Sektor 101",
      start: { floor: 1, firstRoomId: "r101", startsOn: MONDAY },
    };
    const all = [lower, ...places];
    const example = exampleOf(all, ROOMS, plan, "2026-12-31");

    expect(example?.room.number).toBe("201");
    expect(example?.rounds).toEqual([
      { startsOn: "2026-12-31", places: ["Sektor 203"] },
      { startsOn: "2027-01-01", places: ["Sektor 202"] },
      { startsOn: "2027-01-02", places: ["Sektor 201"] },
      { startsOn: "2027-01-03", places: ["Sektor 203"] },
    ]);
  });

  it("is nothing in a dorm without places", () => {
    expect(exampleOf([], ROOMS, [], MONDAY)).toBeNull();
  });
});
