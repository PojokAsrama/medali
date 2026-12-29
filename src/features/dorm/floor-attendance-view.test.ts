import { describe, expect, it } from "vitest";
import type { Participant } from "./count-view";
import {
  choicesIn,
  floorMarks,
  floorNumbers,
  floorResidents,
  floorRooms,
  floorStatusWords,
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

describe("floorNumbers", () => {
  it("counts Telat as Hadir, and Izin and Tidak hadir as Kurang", () => {
    const residents = [ON_3, ALSO_ON_3, ON_4, OTHER_DORM];
    const choices = { a: "present", b: "late", c: "excused" } as const;
    expect(floorNumbers(residents, choices)).toEqual({
      total: 4,
      present: 2,
      missing: 2,
    });
  });
});

describe("presentWords", () => {
  it("says how many of the residents count as Hadir, Telat among them", () => {
    expect(
      presentWords([ON_3, ALSO_ON_3], { b: "present", c: "present" }),
    ).toBe("1 dari 2 hadir");
    expect(presentWords([ON_3, ALSO_ON_3], { a: "late", b: "present" })).toBe(
      "2 dari 2 hadir",
    );
    expect(presentWords([], {})).toBe("0 dari 0 hadir");
  });
});

describe("withRoomTicked", () => {
  const room = [ON_3, ALSO_ON_3];

  it("makes every resident of the room who is Tidak hadir Hadir, keeping Telat and the others", () => {
    expect(withRoomTicked({ a: "late", c: "present" }, room)).toEqual({
      a: "late",
      b: "present",
      c: "present",
    });
  });

  it("makes every resident of the room Tidak hadir when none is, keeping the others", () => {
    expect(
      withRoomTicked({ a: "present", b: "late", c: "present" }, room),
    ).toEqual({ a: "absent", b: "absent", c: "present" });
  });
});

describe("roomButtonWords", () => {
  it("says Hadir semua while someone in the room is Tidak hadir, then Kosongkan", () => {
    expect(roomButtonWords([ON_3, ALSO_ON_3], { a: "present" })).toBe(
      "Hadir semua",
    );
    expect(
      roomButtonWords([ON_3, ALSO_ON_3], { a: "present", b: "late" }),
    ).toBe("Kosongkan");
  });
});

describe("floorMarks", () => {
  it("marks those chosen Hadir and every other resident of the floor Tidak hadir, without notes", () => {
    expect(floorMarks([ON_3, ALSO_ON_3], { b: "present" })).toEqual({
      a: { isAbsent: true, note: "" },
      b: { isAbsent: false, note: "" },
    });
  });

  it("marks one chosen Telat as Hadir with the reason Telat", () => {
    expect(floorMarks([ON_3], { a: "late" })).toEqual({
      a: { isAbsent: false, note: "", reason: "late" },
    });
  });
});

describe("choicesIn", () => {
  it("gives the choice a count keeps of each resident of the floor", () => {
    const marks = {
      a: { isAbsent: false, note: "" },
      b: { isAbsent: false, note: "", reason: "late" as const },
      c: { isAbsent: false, note: "" },
    };
    expect(choicesIn(marks, [ON_3, ALSO_ON_3, ON_4])).toEqual({
      a: "present",
      b: "late",
      c: "present",
    });
    expect(choicesIn({ a: { isAbsent: true, note: "" } }, [ON_3])).toEqual({
      a: "absent",
    });
  });
});

describe("floorStatusWords", () => {
  const kept = {
    version: 1,
    savedAt: new Date("2026-11-26T05:10:00Z"),
    savedBy: "Komandan Uji",
  };
  const both = [ON_3, ALSO_ON_3];

  it("says a floor is not filled yet, or by whom it was saved last", () => {
    expect(floorStatusWords(null, both, {})).toContain("Belum diisi.");
    const words = floorStatusWords(kept, both, { a: "present", b: "absent" });
    expect(words).toMatch(/^Sudah diisi, .* oleh Komandan Uji\./);
  });

  it("does not say filled of a floor saved for other residents than those shown", () => {
    expect(floorStatusWords(kept, both, {})).toContain("Belum diisi.");
  });

  it("says so when only some of the residents shown are filled", () => {
    const words = floorStatusWords(kept, both, { a: "present" });
    expect(words).toMatch(/^Sebagian sudah diisi, .* oleh Komandan Uji\./);
    expect(words).toContain("Yang belum diisi");
  });
});
