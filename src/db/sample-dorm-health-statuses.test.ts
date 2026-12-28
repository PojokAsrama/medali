import { describe, expect, it } from "vitest";
import { SAMPLE_DORM_HEALTH_STATUSES } from "./sample-dorm-health-statuses";
import { SAMPLE_DORM_HEALTH_NOTES } from "./sample-health-notes";

const NOTED = new Set(SAMPLE_DORM_HEALTH_NOTES.map((note) => note.resident));

describe("the sample dorm health statuses", () => {
  it("are one per resident, each a resident with a health note, so the list holds them", () => {
    const residents = SAMPLE_DORM_HEALTH_STATUSES.map((each) => each.resident);
    expect(new Set(residents).size).toBe(residents.length);
    for (const resident of residents) expect(NOTED.has(resident)).toBe(true);
  });

  it("leave some listed residents with none, so the list shows Belum diisi", () => {
    const given = new Set(SAMPLE_DORM_HEALTH_STATUSES.map((s) => s.resident));
    expect([...NOTED].some((resident) => !given.has(resident))).toBe(true);
  });

  it("mark a resident Sembuh, and a mentee of the sample Pengasuh", () => {
    const statuses = SAMPLE_DORM_HEALTH_STATUSES.map((each) => each.status);
    expect(statuses).toContain("recovered");
    const residents = SAMPLE_DORM_HEALTH_STATUSES.map((each) => each.resident);
    expect(residents.some((resident) => resident < 2)).toBe(true);
  });

  it("put a room with Isolasi Asrama alone, and what stood before each status before it", () => {
    for (const { earlier = [], ...now } of SAMPLE_DORM_HEALTH_STATUSES) {
      const places = [...earlier, now];
      for (const { status, room } of places) {
        expect(room !== undefined).toBe(status === "dorm_isolation");
      }
      const days = places.map((place) => place.daysAgo);
      expect(days).toEqual([...new Set(days)].sort((a, b) => b - a));
    }
  });

  it("are set by each of the three roles that may change them", () => {
    const setters = new Set(SAMPLE_DORM_HEALTH_STATUSES.map((s) => s.savedAs));
    expect([...setters].sort()).toEqual([
      "bam_health",
      "dorm_manager",
      "head_of_unit",
    ]);
  });
});
