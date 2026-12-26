import { describe, expect, it } from "vitest";
import { dayPartsOf, nowAndNextOf } from "./activity-day-parts";

const starts = (hours: string[]) =>
  dayPartsOf(hours, (hour) => hour).map(({ title, items }) => [title, items]);

describe("dayPartsOf", () => {
  it("puts an activity under Pagi before 11.00, Siang before 15.00, and Sore dan malam from then", () => {
    expect(
      starts(["00:00", "10:59", "11:00", "14:59", "15:00", "23:59"]),
    ).toEqual([
      ["Pagi", ["00:00", "10:59"]],
      ["Siang", ["11:00", "14:59"]],
      ["Sore dan malam", ["15:00", "23:59"]],
    ]);
  });

  it("leaves out a part without an activity", () => {
    expect(starts(["05:00", "19:00"])).toEqual([
      ["Pagi", ["05:00"]],
      ["Sore dan malam", ["19:00"]],
    ]);
    expect(starts([])).toEqual([]);
  });
});

describe("nowAndNextOf", () => {
  const TODAY = "2026-10-14";
  const held = (name: string, startTime: string, endTime: string) => ({
    name,
    startTime,
    endTime,
  });
  const ITEMS = [
    held("Apel", "05:30", "06:15"),
    held("Senam", "06:00", "07:00"),
    held("Belajar", "19:00", "21:00"),
    held("Ibadah", "19:00", "19:30"),
    held("Malam", "22:00", "22:30"),
  ];
  const at = (time: string, day = TODAY) => {
    const { running, next } = nowAndNextOf(ITEMS, day, { day: TODAY, time });
    return [running.map((one) => one.name), next.map((one) => one.name)];
  };

  it("names every one that goes on, and every one that starts at the next hour", () => {
    expect(at("06:10")).toEqual([
      ["Apel", "Senam"],
      ["Belajar", "Ibadah"],
    ]);
  });

  it("is empty for what there is not: nothing going on, or nothing left today", () => {
    expect(at("12:00")).toEqual([[], ["Belajar", "Ibadah"]]);
    expect(at("22:15")).toEqual([["Malam"], []]);
    expect(at("23:00")).toEqual([[], []]);
  });

  it("is empty on another day", () => {
    expect(at("06:10", "2026-10-15")).toEqual([[], []]);
    expect(at("06:10", "2026-10-13")).toEqual([[], []]);
  });
});
