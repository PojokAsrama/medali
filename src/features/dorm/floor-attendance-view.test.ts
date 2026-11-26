import { describe, expect, it } from "vitest";
import type { Participant } from "./count-view";
import {
  floorMarks,
  floorResidents,
  floorRooms,
  floorStatusWords,
  presentIn,
  presentWords,
  roomButtonWords,
  withRoomTicked,
} from "./floor-attendance-view";

function resident(id: string, dorm: Participant["dorm"], room: string | null) {
  return { id, name: `Penghuni ${id}`, nim: `99${id}`, dorm, room };
}

const ON_3 = resident("a", "dana_rakca", "301");
const ALSO_ON_3 = resident("b", "dana_rakca", "334");
const ON_4 = resident("c", "dana_rakca", "401");
const OTHER_DORM = resident("d", "cipta_bakti", "312");
const NO_ROOM = resident("e", "dana_rakca", null);

describe("floorResidents", () => {
  it("keeps the residents of rooms on that floor of that dorm only", () => {
    const all = [ON_3, ALSO_ON_3, ON_4, OTHER_DORM, NO_ROOM];
    expect(floorResidents(all, { dorm: "dana_rakca", floor: 3 })).toEqual([
      ON_3,
      ALSO_ON_3,
    ]);
  });
});

describe("floorRooms", () => {
  it("puts the residents in one group per room, in room-number order", () => {
    const in310 = resident("f", "dana_rakca", "310");
    const alsoIn301 = resident("g", "dana_rakca", "301");
    const in302 = resident("h", "dana_rakca", "302");
    expect(floorRooms([in310, ON_3, in302, alsoIn301])).toEqual([
      { room: "301", residents: [ON_3, alsoIn301] },
      { room: "302", residents: [in302] },
      { room: "310", residents: [in310] },
    ]);
  });

  it("gives no rooms for a floor without residents", () => {
    expect(floorRooms([])).toEqual([]);
  });
});

describe("presentWords", () => {
  it("says how many of the residents are ticked Hadir", () => {
    expect(presentWords([ON_3, ALSO_ON_3], new Set(["b", "c"]))).toBe(
      "1 dari 2 hadir",
    );
    expect(presentWords([], new Set())).toBe("0 dari 0 hadir");
  });
});

describe("withRoomTicked", () => {
  const room = [ON_3, ALSO_ON_3];

  it("ticks every resident of the room when not all are ticked, keeping the others", () => {
    expect(withRoomTicked(new Set(["a", "c"]), room)).toEqual(
      new Set(["a", "b", "c"]),
    );
  });

  it("unticks every resident of the room when all are ticked, keeping the others", () => {
    expect(withRoomTicked(new Set(["a", "b", "c"]), room)).toEqual(
      new Set(["c"]),
    );
  });
});

describe("roomButtonWords", () => {
  it("says Hadir semua until the whole room is ticked, then Kosongkan", () => {
    expect(roomButtonWords([ON_3, ALSO_ON_3], new Set(["a"]))).toBe(
      "Hadir semua",
    );
    expect(roomButtonWords([ON_3, ALSO_ON_3], new Set(["a", "b"]))).toBe(
      "Kosongkan",
    );
  });
});

describe("floorMarks", () => {
  it("marks those ticked Hadir and every other resident of the floor Tidak hadir, without notes", () => {
    expect(floorMarks([ON_3, ALSO_ON_3], ["b"])).toEqual({
      a: { isAbsent: true, note: "" },
      b: { isAbsent: false, note: "" },
    });
  });
});

describe("presentIn", () => {
  it("gives the residents of the floor a count keeps as Hadir", () => {
    const marks = {
      a: { isAbsent: false, note: "" },
      b: { isAbsent: true, note: "" },
      c: { isAbsent: false, note: "" },
    };
    expect(presentIn(marks, [ON_3, ALSO_ON_3])).toEqual(["a"]);
  });
});

describe("floorStatusWords", () => {
  it("says a floor is not filled yet, or by whom it was saved last", () => {
    expect(floorStatusWords(null)).toContain("Belum diisi.");
    const kept = {
      version: 1,
      savedAt: new Date("2026-11-26T05:10:00Z"),
      savedBy: "Komandan Uji",
    };
    expect(floorStatusWords(kept)).toContain("oleh Komandan Uji");
  });
});
