import { describe, expect, it } from "vitest";
import { AUDIENCES, ROUTINE_PATTERNS } from "@/features/dorm/activity-ids";
import { isFilledByKerohanian } from "@/features/dorm/activity-row";
import { PAGE_SIZE } from "@/ui/list-pages";
import { sampleDormActivities } from "./sample-dorm-activities";

const DAY = "2026-10-14";
const samples = sampleDormActivities(DAY);
const current = samples.map(({ versions }) => {
  const open = versions.find((version) => version.shownUntil === null);
  if (!open) throw new Error("A sample activity has no version without end.");
  return open;
});
const oneOffs = current.filter((version) => version.pattern === "once");

describe("sampleDormActivities", () => {
  it("gives each activity one version without a last day", () => {
    for (const { versions } of samples) {
      const open = versions.filter((version) => version.shownUntil === null);

      expect(open).toHaveLength(1);
    }
  });

  it("has a repeating activity of every pattern", () => {
    for (const pattern of ROUTINE_PATTERNS) {
      expect(current.map((version) => version.pattern)).toContain(pattern);
    }
  });

  it("has activities for every resident, for the men, for the women and for one dorm", () => {
    const audiences = current.map((version) => version.audience);
    const dorms = AUDIENCES.filter(
      (audience) => !["all", "men", "women"].includes(audience),
    );

    expect(audiences).toEqual(expect.arrayContaining(["all", "men", "women"]));
    expect(audiences.some((audience) => dorms.includes(audience))).toBe(true);
  });

  it("has an activity for some religions, and one for one study program of the two dorms", () => {
    expect(
      current.find((version) => version.religions.length > 1),
    ).toMatchObject({
      name: "Persekutuan doa penghuni",
      religions: ["protestant", "catholic"],
    });
    expect(
      current.find((version) => version.studyPrograms.length > 0),
    ).toMatchObject({
      audience: "dana_rakca_and_cipta_bakti",
      studyPrograms: ["D3 Pajak"],
    });
  });

  it("has an activity that was changed, whose earlier version ends the day before the newer one starts", () => {
    const changed = samples.filter(({ versions }) => versions.length > 1);

    expect(changed).toHaveLength(1);
    const [before, after] = changed[0]?.versions ?? [];
    expect(before?.shownUntil).toBe("2026-09-29");
    expect(after?.shownFrom).toBe("2026-09-30");
    expect(before?.startTime).not.toBe(after?.startTime);
  });

  it("has an activity with a day off", () => {
    const daysOff = samples.flatMap((sample) => sample.daysOff);

    expect(daysOff).toEqual(["2026-10-08"]);
  });

  it("has one-off activities that are over, today and to come, more than one page of them", () => {
    const days = oneOffs.map((version) => version.startsOn);

    expect(days.filter((day) => day < DAY).length).toBeGreaterThan(1);
    expect(days.filter((day) => day === DAY)).toHaveLength(5);
    expect(days.filter((day) => day > DAY).length).toBeGreaterThan(1);
    expect(oneOffs.length).toBeGreaterThan(PAGE_SIZE);
  });

  it("has activities today that are over early, that last all day and that start late", () => {
    const daily = current.filter((version) => version.pattern === "daily");
    const allDay = oneOffs.find(
      (version) => version.startsOn === DAY && version.startTime === "00:00",
    );

    expect(daily.some((version) => version.endTime < "07:00")).toBe(true);
    expect(daily.some((version) => version.startTime >= "22:00")).toBe(true);
    expect(allDay).toMatchObject({ startTime: "00:00", endTime: "23:59" });
  });

  it("has one activity today that the floor commanders fill, not of Kategori Ibadah", () => {
    const byCommanders = current.filter(
      (version) => version.byFloorCommanders && !isFilledByKerohanian(version),
    );

    expect(byCommanders).toMatchObject([
      { name: "Apel lantai", category: "roll_call", startsOn: DAY },
    ]);
  });

  it("has worship today that BAM - Kerohanian fills by floor, for Hindu, Buddha and Konghucu, and for Semua agama", () => {
    const byKerohanian = current.filter(isFilledByKerohanian);

    expect(byKerohanian).toContainEqual(
      expect.objectContaining({
        name: "Persembahyangan pagi bersama",
        startsOn: DAY,
        religions: ["hindu", "buddhist", "confucian"],
      }),
    );
    expect(byKerohanian).toContainEqual(
      expect.objectContaining({
        name: "Doa bersama penghuni asrama",
        startsOn: DAY,
        religions: [],
      }),
    );
  });

  it("has Sholat Dhuhur today from 12:00 to 12:30 and Sholat Maghrib every day, for the Muslim residents, filled by floor by BAM - Kerohanian", () => {
    const byKerohanian = current.filter(isFilledByKerohanian);

    expect(byKerohanian).toContainEqual(
      expect.objectContaining({
        name: "Sholat Dhuhur berjamaah",
        category: "worship",
        pattern: "once",
        startsOn: DAY,
        startTime: "12:00",
        endTime: "12:30",
        religions: ["islam"],
      }),
    );
    expect(byKerohanian).toContainEqual(
      expect.objectContaining({
        name: "Sholat Maghrib berjamaah",
        pattern: "daily",
        religions: ["islam"],
      }),
    );
  });

  it("has a type for Telat and for Tidak hadir on Sholat Maghrib and on Apel lantai, and only on activities filled by floor", () => {
    const withTypes = samples
      .flatMap((sample) => sample.versions)
      .filter((version) => version.lateType ?? version.absentType);

    expect(withTypes.map((version) => version.name).sort()).toEqual([
      "Apel lantai",
      "Sholat Maghrib berjamaah",
    ]);
    for (const version of withTypes) {
      expect(version.byFloorCommanders).toBe(true);
      expect(version.lateType).toMatch(/^Terlambat /);
      expect(version.absentType).toMatch(/^Tidak mengikuti /);
    }
  });

  it("ends each after its first hour, and a one-off on its own day", () => {
    for (const version of current) {
      expect(version.endTime > version.startTime).toBe(true);
    }
    for (const version of oneOffs) {
      expect(version.endsOn).toBe(version.startsOn);
    }
  });

  it("moves with the day it is made for", () => {
    const later = sampleDormActivities("2027-03-02");

    expect(later[0]?.versions[0]?.startsOn).not.toBe(
      samples[0]?.versions[0]?.startsOn,
    );
  });
});
