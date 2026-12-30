import { describe, expect, it } from "vitest";
import { firstMonday, planPastedPlaces } from "./cleaning-paste";
import type { ListedPlace } from "./cleaning-place-list";

const room = (number: string) => ({
  id: `r${number}`,
  floor: Number(number.charAt(0)),
  number,
});

const ROOMS = ["201", "202", "203", "301"].map(room);

function kept(id: string, name: string, floor: number | null): ListedPlace {
  const start =
    floor === null
      ? null
      : {
          floor,
          firstRoomId: `r${floor}01`,
          firstRoomNumber: `${floor}01`,
          startsOn: "2026-12-21",
        };
  return { id, dorm: "cipta_bakti", name, start };
}

const planOf = (sent: string, places: ListedPlace[] = []) =>
  planPastedPlaces(sent, { floor: 2, places, rooms: ROOMS });

const readOf = (sent: string) =>
  planOf(sent).places.map((place) => [place.name, place.room.number]);

const reasonsOf = (sent: string, places: ListedPlace[] = []) =>
  planOf(sent, places).faults.map(({ line, reason }) => [line, reason]);

describe("firstMonday", () => {
  const MONDAY = "2026-12-28";
  const running = kept("a", "Musala", 2);

  it("is this week's on a floor without places, next week's on one already running", () => {
    expect(firstMonday([], 2, MONDAY)).toBe(MONDAY);
    expect(firstMonday([running], 3, MONDAY)).toBe(MONDAY);
    expect(firstMonday([kept("b", "Teras", null)], 2, MONDAY)).toBe(MONDAY);
    expect(firstMonday([running], 2, MONDAY)).toBe("2027-01-04");
  });

  it("stays the start pasted before, while that is still to come", () => {
    const pasted = kept("a", "Musala", 2);
    if (pasted.start) pasted.start.startsOn = "2027-01-11";

    expect(firstMonday([running, pasted], 2, MONDAY)).toBe("2027-01-11");
  });
});

describe("planPastedPlaces", () => {
  it("reads a name and its room in each way staff write them", () => {
    const ways = [
      "Musala - 201",
      "Musala-201",
      "Musala: Kamar 201",
      "Musala\t201",
      "Musala – CB-201",
      "Musala\tDR-201",
      "Musala CB-201",
      "  Musala = 201  \r",
    ];
    for (const way of ways) expect(readOf(way)).toEqual([["Musala", "201"]]);
  });

  it("keeps numbers and signs inside a name", () => {
    expect(readOf("Koridor 223 s.d. 232, & Lift - Umum - 202")).toEqual([
      ["Koridor 223 s.d. 232, & Lift - Umum", "202"],
    ]);
  });

  it("passes empty lines, and names the line of each fault as it stands in the box", () => {
    const { places, faults } = planOf("\nMusala - 201\n\nTangga 202");

    expect(places).toHaveLength(1);
    expect(faults).toEqual([
      {
        line: 4,
        text: "Tangga 202",
        reason:
          "Tulis nama tempat, tanda hubung, lalu nomor kamar, misalnya Musala - 201.",
      },
    ]);
  });

  it("refuses a room that is not on the floor or has no students, and a short name", () => {
    expect(reasonsOf("Musala - 301\nTangga - 299\nAB - 201")).toEqual([
      [1, "Kamar 301 tidak ada di lantai 2 atau tidak berisi mahasiswa."],
      [2, "Kamar 299 tidak ada di lantai 2 atau tidak berisi mahasiswa."],
      [3, "Nama tempat minimal 3 huruf."],
    ]);
  });

  it("refuses a room or a name given twice, whatever its capitals", () => {
    expect(reasonsOf("Musala - 201\nTangga - 201\nMUSALA - 202")).toEqual([
      [2, "Kamar ini sudah dipakai di baris lain. Satu kamar satu tempat."],
      [3, "Nama tempat ini sudah dipakai di baris lain."],
    ]);
  });

  it("refuses a list without lines, and a line far too long", () => {
    expect(reasonsOf(" \n ")).toEqual([
      [0, "Tempel daftar tempat lebih dulu."],
    ]);
    expect(planOf(`${"a ".repeat(5000)}- 201`).faults).toHaveLength(1);
  });

  it("gives a place the dorm has a new start, also one not set yet, and adds the others", () => {
    const places = [kept("a", "Musala", 2), kept("b", "Tangga", null)];
    const plan = planOf("MUSALA - 202\nTangga - 201\nLorong - 203", places);

    expect(plan.places.map((place) => place.placeId)).toEqual(["a", "b", null]);
    expect(plan.unnamed).toEqual([]);
    expect(plan.roomsLeft).toEqual([]);
  });

  it("refuses a name of another floor of the dorm", () => {
    expect(reasonsOf("Musala - 201", [kept("a", "Musala", 3)])).toEqual([
      [1, "Nama ini sudah dipakai tempat di lantai 3."],
    ]);
  });

  it("tells which places of the floor and which rooms the list leaves out", () => {
    const places = [kept("a", "Gudang", 2), kept("b", "Teras", 3)];
    const plan = planOf("Musala - 202", places);

    expect(plan.unnamed.map((place) => place.id)).toEqual(["a"]);
    expect(plan.roomsLeft.map((each) => each.number)).toEqual(["201", "203"]);
  });
});
