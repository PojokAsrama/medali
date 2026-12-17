import { describe, expect, it } from "vitest";
import {
  COMMANDER_FLOORS,
  COMMANDER_ROOMS,
  commanderDormsReached,
  commanderFloorOf,
  floorOfRoom,
  inRoomOrder,
  isOnFloor,
  ROTATION_START,
  rotatedRoom,
  startRoomOf,
} from "./floor-commanders";

describe("COMMANDER_ROOMS", () => {
  it("holds the seven start rooms of Cipta Bakti and of Dana Rakca, one on each floor from 2 to 8", () => {
    expect(COMMANDER_ROOMS).toEqual({
      cipta_bakti: ["212", "312", "413", "512", "612", "712", "812"],
      dana_rakca: ["235", "334", "434", "534", "634", "734", "835"],
    });
    expect(COMMANDER_FLOORS).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(ROTATION_START).toBe("2026-11-26");
  });
});

describe("startRoomOf", () => {
  it("is the start room of that floor of that dorm", () => {
    expect(startRoomOf({ dorm: "cipta_bakti", floor: 4 })).toBe("413");
    expect(startRoomOf({ dorm: "dana_rakca", floor: 8 })).toBe("835");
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

describe("commanderFloorOf", () => {
  it("gives the dorm and floor of a room on a floor with floor commanders", () => {
    expect(commanderFloorOf({ dorm: "cipta_bakti", floor: 4 })).toEqual({
      dorm: "cipta_bakti",
      floor: 4,
    });
    expect(commanderFloorOf({ dorm: "dana_rakca", floor: 8 })).toEqual({
      dorm: "dana_rakca",
      floor: 8,
    });
  });

  it("is null on floor 1, in another dorm, and without a room", () => {
    expect(commanderFloorOf({ dorm: "dana_rakca", floor: 1 })).toBeNull();
    expect(commanderFloorOf({ dorm: "wismantara_putra", floor: 2 })).toBeNull();
    expect(commanderFloorOf(null)).toBeNull();
  });
});

describe("inRoomOrder", () => {
  it("puts room numbers in number order", () => {
    expect(inRoomOrder(["213", "201", "210", "212"])).toEqual([
      "201",
      "210",
      "212",
      "213",
    ]);
    expect(inRoomOrder(["210", "29", "201A", "201"])).toEqual([
      "29",
      "201",
      "201A",
      "210",
    ]);
  });
});

describe("rotatedRoom", () => {
  const start = { day: "2026-11-26", room: "212" };
  const rooms = ["213", "201", "212", "210"];

  it("is the fixed room on its own day", () => {
    expect(rotatedRoom(start, rooms, "2026-11-26")).toBe("212");
  });

  it("moves one room with residents a day, in number order", () => {
    expect(rotatedRoom(start, rooms, "2026-11-27")).toBe("213");
  });

  it("goes back to the first room after the last", () => {
    expect(rotatedRoom(start, rooms, "2026-11-28")).toBe("201");
    expect(rotatedRoom(start, rooms, "2026-11-29")).toBe("210");
    expect(rotatedRoom(start, rooms, "2026-11-30")).toBe("212");
  });

  it("starts from the next room with residents when the fixed room has none", () => {
    const chosen = { day: "2026-12-01", room: "211" };
    expect(rotatedRoom(chosen, rooms, "2026-12-01")).toBe("212");
    expect(rotatedRoom(chosen, rooms, "2026-12-02")).toBe("213");
  });

  it("starts from the first room when no room after the fixed one has residents", () => {
    const chosen = { day: "2026-12-01", room: "220" };
    expect(rotatedRoom(chosen, rooms, "2026-12-01")).toBe("201");
  });

  it("steps back for a day before the fixed one", () => {
    expect(rotatedRoom(start, rooms, "2026-11-25")).toBe("210");
  });

  it("is null for a floor with no room with residents", () => {
    expect(rotatedRoom(start, [], "2026-11-27")).toBeNull();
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

describe("commanderDormsReached", () => {
  it("gives both dorms with floor commanders to an account that reaches every dorm", () => {
    expect(commanderDormsReached("every_dorm", null)).toEqual([
      "dana_rakca",
      "cipta_bakti",
    ]);
  });

  it.each(["dana_rakca", "cipta_bakti"] as const)(
    "gives only %s to an account kept to the dorm it lives in there",
    (dorm) => {
      expect(commanderDormsReached("own_dorm", dorm)).toEqual([dorm]);
    },
  );

  it("gives no dorm to an account kept to its own dorm that lives in no dorm with floor commanders", () => {
    expect(commanderDormsReached("own_dorm", null)).toEqual([]);
    expect(commanderDormsReached("own_dorm", "wismantara_putra")).toEqual([]);
  });

  it("gives no dorm to an account that may not do the action", () => {
    expect(commanderDormsReached("none", "dana_rakca")).toEqual([]);
  });
});
