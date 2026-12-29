import { describe, expect, it } from "vitest";
import type { ActivityRow } from "./activity-row";
import { categoryOf, nameKey, planSchedule } from "./schedule-message-plan";
import { readScheduleMessage } from "./schedule-message-read";
import { TEST_ROW } from "./test-activities";

const row = (id: string, name: string, more: Partial<ActivityRow> = {}) => ({
  ...TEST_ROW,
  id,
  name,
  ...more,
});

const MEAL = row("meal", "Makan Pagi", {
  startTime: "06:00",
  endTime: "07:00",
});
const PRAYER = row("prayer", "Salat Magrib", {
  startTime: "18:00",
  endTime: "18:30",
});
const ROLL = row("roll", "Apel Malam", {
  startTime: "21:00",
  endTime: "21:30",
});
const AWAY = row("away", "Apel Malam", { audience: "wismantara_putra" });

const planOf = (message: string, activities = [MEAL, PRAYER, ROLL]) =>
  planSchedule(readScheduleMessage(`Senin, 28 Desember 2026\n${message}`), {
    activities,
    addedIds: new Set(),
    today: "2026-12-28",
  });

describe("planSchedule", () => {
  it("gives each dorm its own part and starts at the earliest", () => {
    const { activities } = planOf(
      "*MAKAN PAGI (Cipta Bakti)*\n⏰ : 06.05\n*MAKAN PAGI (Dana Rakca)*\n⏰ : 06.50",
    );
    expect(activities).toMatchObject([
      {
        activityId: "meal",
        startTime: "06:05",
        endTime: "07:00",
        parts: [{ dorm: "cipta_bakti" }, { dorm: "dana_rakca" }],
      },
    ]);
  });

  it("keeps the usual start for a dorm the message does not name", () => {
    const { activities } = planOf("*MAKAN PAGI (Dana Rakca)*\n⏰ : 06.50");
    expect(activities).toMatchObject([{ startTime: "06:00" }]);
  });

  it("matches another spelling and keeps the usual length past the end", () => {
    const { activities, unmentioned } = planOf("*SHOLAT MAGHRIB*\n⏰ : 18.40");
    expect(activities).toMatchObject([
      { activityId: "prayer", startTime: "18:40", endTime: "19:10" },
    ]);
    expect(unmentioned.map((each) => each.id)).toEqual(["meal", "roll"]);
  });

  it("adds what no activity is named, for the dorm of its title", () => {
    const { activities } = planOf("*LITERASI HARIAN (Dana Rakca)*\n⏰ : 17.30");
    expect(activities).toMatchObject([
      {
        activityId: null,
        name: "Literasi Harian",
        category: "study_together",
        audience: "dana_rakca",
        startTime: "17:30",
        endTime: "18:30",
      },
    ]);
  });

  it("leaves the activities of other dorms alone", () => {
    const { unmentioned } = planOf("*SENAM*\n⏰ : 05.00", [AWAY]);
    expect(unmentioned).toEqual([]);
  });

  it("refuses a date gone by", () => {
    const plan = planSchedule(
      readScheduleMessage("Minggu, 27 Desember 2026\n*SENAM*\n⏰ : 05.00"),
      { activities: [], addedIds: new Set(), today: "2026-12-28" },
    );
    expect(plan.faults[0]?.reason).toMatch("sudah lewat");
    expect(plan.activities).toEqual([]);
  });

  it("refuses an activity marked off on the date", () => {
    const off = { ...ROLL, daysOff: ["2026-12-28"] };
    const { faults } = planOf("*APEL MALAM*\n⏰ : 21.20", [off]);
    expect(faults[0]?.reason).toMatch("ditandai tidak ada kegiatan");
  });

  it("tells a Kategori from the name", () => {
    expect(categoryOf("Ibadah Pagi")).toBe("worship");
    expect(categoryOf("Pembersihan Umum")).toBe("cleaning");
    expect(categoryOf("Makan Malam")).toBe("meal");
    expect(categoryOf("Kerja bakti")).toBe("other");
    expect(nameKey("Sholat Maghrib")).toBe(nameKey("Salat Magrib"));
  });
});
