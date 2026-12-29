import { describe, expect, it } from "vitest";
import { mondayOf, noteOf, weekOf } from "./activity-week";
import { TEST_ROW } from "./test-activities";

// 14 October 2026 is a Wednesday.
const WEDNESDAY = "2026-10-14";

describe("mondayOf", () => {
  it("gives the Senin of the week, Minggu being its last day", () => {
    expect(mondayOf(WEDNESDAY)).toBe("2026-10-12");
    expect(mondayOf("2026-10-12")).toBe("2026-10-12");
    expect(mondayOf("2026-10-18")).toBe("2026-10-12");
    expect(mondayOf("2026-10-19")).toBe("2026-10-19");
  });
});

describe("noteOf", () => {
  it("says the place and who leads it", () => {
    expect(noteOf(TEST_ROW)).toBe("Lapangan uji · Pelatih Tim Pelatih Uji");
  });

  it("says which religions an activity is for, and leaves out an empty place", () => {
    const worship = {
      ...TEST_ROW,
      location: "",
      religions: ["islam" as const],
      organiser: "bam" as const,
      organiserName: "",
    };

    expect(noteOf(worship)).toBe("Khusus Islam · BAM");
  });
});

describe("weekOf", () => {
  it("holds the seven days from Senin to Minggu, named", () => {
    const week = weekOf([TEST_ROW], WEDNESDAY);

    expect(week.map((day) => day.day)).toEqual([
      "2026-10-12",
      "2026-10-13",
      "2026-10-14",
      "2026-10-15",
      "2026-10-16",
      "2026-10-17",
      "2026-10-18",
    ]);
    expect(week.map((day) => day.weekday)).toEqual([
      "Senin",
      "Selasa",
      "Rabu",
      "Kamis",
      "Jumat",
      "Sabtu",
      "Minggu",
    ]);
  });

  it("lists on each day the activities held on it, earliest first, with their hours", () => {
    const evening = {
      ...TEST_ROW,
      id: "00000000-0000-4000-8000-00000000a0e1",
      name: "Sholat uji",
      startTime: "18:10",
      endTime: "18:20",
    };
    const saturdayOnly = {
      ...TEST_ROW,
      id: "00000000-0000-4000-8000-00000000a0e2",
      name: "Olahraga uji",
      pattern: "weekly" as const,
      weekdays: [6],
    };

    const week = weekOf([evening, saturdayOnly, TEST_ROW], WEDNESDAY);

    expect(week[2]?.lines.map((line) => line.name)).toEqual([
      "Apel pagi uji",
      "Sholat uji",
    ]);
    expect(week[2]?.lines[1]).toMatchObject({
      startTime: "18:10",
      endTime: "18:20",
      category: "roll_call",
      location: "Lapangan uji",
    });
    expect(week[5]?.lines.map((line) => line.name)).toEqual([
      "Apel pagi uji",
      "Olahraga uji",
      "Sholat uji",
    ]);
  });

  it("leaves a day empty when nothing is held on it", () => {
    const ended = { ...TEST_ROW, endsOn: "2026-10-13" };

    const week = weekOf([ended], WEDNESDAY);

    expect(week[1]?.lines).toHaveLength(1);
    expect(week[2]?.lines).toEqual([]);
  });
});
