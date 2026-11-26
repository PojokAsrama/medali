import { describe, expect, it } from "vitest";
import {
  COMMANDER_ROOMS,
  commandedFloor,
  floorOfRoom,
  isOnFloor,
} from "./floor-commanders";

describe("COMMANDER_ROOMS", () => {
  it("holds the seven rooms of Cipta Bakti and of Dana Rakca, one on each floor from 2 to 8", () => {
    expect(COMMANDER_ROOMS).toEqual({
      cipta_bakti: ["212", "312", "413", "512", "612", "712", "812"],
      dana_rakca: ["235", "334", "434", "534", "634", "734", "835"],
    });
  });
});

describe("floorOfRoom", () => {
  it("is the first digit of the room number", () => {
    expect(floorOfRoom("212")).toBe(2);
    expect(floorOfRoom("835")).toBe(8);
    expect(floorOfRoom("101A")).toBe(1);
  });

  it("is null for a number that does not start with a floor from 1 to 8", () => {
    expect(floorOfRoom("")).toBeNull();
    expect(floorOfRoom("A12")).toBeNull();
    expect(floorOfRoom("912")).toBeNull();
    expect(floorOfRoom("012")).toBeNull();
  });
});

describe("commandedFloor", () => {
  it("gives the dorm and floor of a resident of a commander room", () => {
    expect(commandedFloor({ dorm: "cipta_bakti", number: "413" })).toEqual({
      dorm: "cipta_bakti",
      floor: 4,
    });
    expect(commandedFloor({ dorm: "dana_rakca", number: "235" })).toEqual({
      dorm: "dana_rakca",
      floor: 2,
    });
  });

  it("is null for a room that is not a commander room of its own dorm", () => {
    expect(commandedFloor({ dorm: "cipta_bakti", number: "235" })).toBeNull();
    expect(commandedFloor({ dorm: "dana_rakca", number: "212" })).toBeNull();
    expect(commandedFloor({ dorm: "dana_rakca", number: "236" })).toBeNull();
    expect(
      commandedFloor({ dorm: "wismantara_putra", number: "212" }),
    ).toBeNull();
  });

  it("is null for a resident without a room", () => {
    expect(commandedFloor(null)).toBeNull();
  });
});

describe("isOnFloor", () => {
  const floor = { dorm: "dana_rakca", floor: 3 } as const;

  it("takes a resident of a room on that floor of that dorm", () => {
    expect(isOnFloor({ dorm: "dana_rakca", room: "301" }, floor)).toBe(true);
    expect(isOnFloor({ dorm: "dana_rakca", room: "334" }, floor)).toBe(true);
  });

  it("leaves out another floor, another dorm, and a resident without a room", () => {
    expect(isOnFloor({ dorm: "dana_rakca", room: "401" }, floor)).toBe(false);
    expect(isOnFloor({ dorm: "cipta_bakti", room: "301" }, floor)).toBe(false);
    expect(isOnFloor({ dorm: "dana_rakca", room: null }, floor)).toBe(false);
  });
});
