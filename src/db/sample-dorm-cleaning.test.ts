import { describe, expect, it } from "vitest";
import { sampleCleaningDuties } from "./sample-dorm-cleaning";

const TODAY = "2026-10-14";
const TURNS = [
  { place: "Lapangan Apel", roomNumber: "101" },
  { place: "Ruang Komunal", roomNumber: "102" },
  { place: "Ruang Mesin Cuci", roomNumber: "201" },
  { place: "Kamar Mandi", roomNumber: "202" },
  { place: "Ruang Makan", roomNumber: "301" },
];

describe("sampleCleaningDuties", () => {
  const duties = sampleCleaningDuties(TODAY, () => TURNS);
  const first = duties.filter((duty) => duty.repeatOf === null);

  it("gives every room its place on the three days before, and nothing new today", () => {
    const days = [...new Set(first.map((duty) => duty.day))];

    expect(days).toEqual(["2026-10-11", "2026-10-12", "2026-10-13"]);
    for (const day of days) {
      const turns = first
        .filter((duty) => duty.day === day)
        .map(({ place, roomNumber }) => ({ place, roomNumber }));
      expect(turns).toEqual(TURNS);
    }
  });

  it("validates the first four of each day but the first of yesterday, which waits, and leaves the others Terjadwal", () => {
    const waiting = first.filter((duty) => duty.status === "judged");

    expect(waiting).toEqual([
      expect.objectContaining({ day: "2026-10-13", place: "Lapangan Apel" }),
    ]);
    expect(first.filter((duty) => duty.status === "validated")).toHaveLength(
      11,
    );
    const others = first.filter((duty) => duty.status === "scheduled");
    expect(others.map((duty) => duty.place)).toEqual([
      "Ruang Makan",
      "Ruang Makan",
      "Ruang Makan",
    ]);
  });

  it("judges every fifth judged duty in turn Tidak memenuhi", () => {
    const notMet = duties.filter((duty) => duty.result === "not_met");
    expect(notMet.map((duty) => [duty.day, duty.place])).toEqual([
      ["2026-10-11", "Ruang Mesin Cuci"],
      ["2026-10-12", "Kamar Mandi"],
    ]);
  });

  it("repeats each validated Tidak memenuhi with the same room on the next day its place is free", () => {
    const repeats = duties.filter((duty) => duty.repeatOf !== null);

    expect(repeats).toHaveLength(2);
    for (const repeat of repeats) {
      const failed = duties[repeat.repeatOf ?? -1];
      expect(failed?.result).toBe("not_met");
      expect(repeat).toMatchObject({
        place: failed?.place,
        roomNumber: failed?.roomNumber,
        day: TODAY,
        status: "scheduled",
        result: null,
      });
    }
  });

  it("gives no duty without turns", () => {
    expect(sampleCleaningDuties(TODAY, () => [])).toEqual([]);
  });
});
