import { describe, expect, it } from "vitest";
import { mondayOf } from "@/academic-periods/weekdays";
import { PLACE_NAME_MAX_LENGTH } from "@/features/dorm/cleaning-ids";
import {
  SAMPLE_DUTY_DORMS,
  SAMPLE_SECTORS,
  sampleTurnsStart,
} from "./sample-cleaning-sectors";
import { SAMPLE_ROOMS, sampleCommanderRooms } from "./sample-dorms";

describe.each(SAMPLE_DUTY_DORMS)("the sample cleaning places of %s", (dorm) => {
  const sectors = SAMPLE_SECTORS[dorm];

  it("are one for each sample room with residents, and none for an empty one", () => {
    const rooms = [...SAMPLE_ROOMS, ...sampleCommanderRooms(dorm)];
    const livedIn = rooms.filter((room) => room.placed > 0);

    expect(sectors.map((sector) => sector.room).sort()).toEqual(
      livedIn.map((room) => room.number).sort(),
    );
  });

  it("have names of their own, short enough to be kept", () => {
    const names = sectors.map((sector) => sector.name.toLowerCase());

    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name.length).toBeLessThanOrEqual(PLACE_NAME_MAX_LENGTH);
    }
  });

  it("hold no number that could be a phone number or a NIM", () => {
    for (const { name } of sectors) expect(name).not.toMatch(/\d{4}/);
  });
});

describe("sampleTurnsStart", () => {
  it("is the Senin of the week before", () => {
    const start = sampleTurnsStart("2026-12-17");

    expect(start).toBe("2026-12-07");
    expect(mondayOf(start)).toBe(start);
  });
});
