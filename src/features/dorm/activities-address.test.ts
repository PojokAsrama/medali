import { describe, expect, it } from "vitest";
import {
  ACTIVITIES_ADDRESS,
  activitiesAddress,
  openedParams,
  readActivitiesParams,
  viewsFor,
} from "./activities-address";

const TODAY = "2026-10-14";

describe("readActivitiesParams", () => {
  it("opens Jadwal harian of today on its first page when the address asks for nothing", () => {
    expect(readActivitiesParams({}, TODAY)).toEqual({
      view: "harian",
      day: TODAY,
      page: 1,
      counted: null,
      floor: null,
    });
  });

  it("takes the list, the day and the page the address names", () => {
    const asked = { lihat: "nonrutin", tgl: "2031-02-28", hal: "3" };

    expect(readActivitiesParams(asked, TODAY)).toEqual({
      view: "nonrutin",
      day: "2031-02-28",
      page: 3,
      counted: null,
      floor: null,
    });
  });

  it.each([
    "",
    "besok",
    "2026-02-30",
    "14-10-2026",
    "1999-12-31",
    "2200-01-01",
    "0000-01-01",
  ])("takes the day %j as today", (tgl) => {
    expect(readActivitiesParams({ tgl }, TODAY).day).toBe(TODAY);
  });

  it.each(["", "0", "-1", "1.5", "dua", "1234567"])(
    "takes the page %j as the first",
    (hal) => {
      expect(readActivitiesParams({ hal }, TODAY).page).toBe(1);
    },
  );

  it("takes the activity Penghitungan kehadiran is open on, and none that is not a key", () => {
    const counted = "00000000-0000-4000-8000-00000000a001";

    expect(readActivitiesParams({ hitung: counted }, TODAY).counted).toBe(
      counted,
    );
    expect(readActivitiesParams({ hitung: "apel" }, TODAY).counted).toBeNull();
  });

  it("takes the floor staff picked, and none that is not a floor with floor commanders", () => {
    expect(
      readActivitiesParams({ lantai: "cipta_bakti-2" }, TODAY).floor,
    ).toEqual({ dorm: "cipta_bakti", floor: 2 });
    for (const lantai of [
      "cipta_bakti-1",
      "cipta_bakti-9",
      "wismantara_putra-2",
      "2",
    ]) {
      expect(readActivitiesParams({ lantai }, TODAY).floor).toBeNull();
    }
  });

  it("takes a list it does not know as Jadwal harian", () => {
    expect(readActivitiesParams({ lihat: "semua" }, TODAY).view).toBe("harian");
  });
});

describe("activitiesAddress", () => {
  it("leaves out Jadwal harian, today and the first page", () => {
    const address = activitiesAddress(
      { view: "harian", day: TODAY, page: 1, counted: null, floor: null },
      TODAY,
    );

    expect(address).toBe(ACTIVITIES_ADDRESS);
  });

  it("names another day of Jadwal harian", () => {
    const address = activitiesAddress(
      {
        view: "harian",
        day: "2026-10-15",
        page: 1,
        counted: null,
        floor: null,
      },
      TODAY,
    );

    expect(address).toBe("/asrama/kegiatan?tgl=2026-10-15");
  });

  it("names the list and its page, and no day, for Kegiatan non rutin", () => {
    const address = activitiesAddress(
      {
        view: "nonrutin",
        day: "2026-10-15",
        page: 2,
        counted: null,
        floor: null,
      },
      TODAY,
    );

    expect(address).toBe("/asrama/kegiatan?lihat=nonrutin&hal=2");
  });

  it("names the activity Penghitungan kehadiran is open on in Jadwal harian only", () => {
    const counted = "00000000-0000-4000-8000-00000000a001";

    expect(
      activitiesAddress(
        { view: "harian", day: TODAY, page: 1, counted, floor: null },
        TODAY,
      ),
    ).toBe(`/asrama/kegiatan?hitung=${counted}`);
    expect(
      activitiesAddress(
        { view: "rutin", day: TODAY, page: 1, counted, floor: null },
        TODAY,
      ),
    ).toBe("/asrama/kegiatan?lihat=rutin");
  });

  it("names the list and another day for Komandan lantai, and reads it back", () => {
    const params = {
      view: "komandan",
      day: "2026-10-15",
      page: 1,
      counted: null,
      floor: null,
    } as const;
    const address = activitiesAddress(params, TODAY);

    expect(address).toBe("/asrama/kegiatan?lihat=komandan&tgl=2026-10-15");
    expect(
      readActivitiesParams({ lihat: "komandan", tgl: "2026-10-15" }, TODAY),
    ).toEqual(params);
  });

  it("names the floor staff picked in Jadwal harian only", () => {
    const floor = { dorm: "dana_rakca", floor: 3 } as const;
    const params = {
      view: "harian",
      day: TODAY,
      page: 1,
      counted: null,
      floor,
    } as const;

    expect(activitiesAddress(params, TODAY)).toBe(
      "/asrama/kegiatan?lantai=dana_rakca-3",
    );
    expect(activitiesAddress({ ...params, view: "rutin" }, TODAY)).toBe(
      "/asrama/kegiatan?lihat=rutin",
    );
  });

  it("names the list for Kegiatan rutin, and the page of the files under it but the first", () => {
    const rutin = {
      view: "rutin",
      day: "2026-10-15",
      page: 1,
      counted: null,
      floor: null,
    } as const;

    expect(activitiesAddress(rutin, TODAY)).toBe(
      "/asrama/kegiatan?lihat=rutin",
    );
    expect(activitiesAddress({ ...rutin, page: 2 }, TODAY)).toBe(
      "/asrama/kegiatan?lihat=rutin&hal=2",
    );
  });

  it("gives an address that reads back as what it was made from", () => {
    const params = {
      view: "harian",
      day: "2027-01-01",
      page: 1,
      counted: null,
      floor: null,
    } as const;
    const address = activitiesAddress(params, TODAY);
    const asked = Object.fromEntries(new URL(address, "http://x").searchParams);

    expect(readActivitiesParams(asked, TODAY)).toEqual(params);
  });
});

describe("viewsFor and openedParams", () => {
  const komandan = {
    view: "komandan",
    day: TODAY,
    page: 1,
    counted: null,
    floor: null,
  } as const;

  it("offers Komandan lantai only to an account that may see the commander rooms", () => {
    const everyone = ["harian", "mingguan", "rutin", "nonrutin"];

    expect(viewsFor(true)).toEqual([...everyone, "komandan"]);
    expect(viewsFor(false)).toEqual(everyone);
  });

  it("opens Jadwal harian for an account that asks for Komandan lantai without the right", () => {
    expect(openedParams(komandan, viewsFor(false)).view).toBe("harian");
    expect(openedParams(komandan, viewsFor(true))).toEqual(komandan);
  });
});

describe("the address of Mingguan", () => {
  const week = {
    view: "mingguan",
    day: "2026-10-21",
    from: "2026-10-13",
    page: 1,
    counted: null,
    floor: null,
  } as const;

  it("names a day of the week and the day Harian returns to, and reads both back", () => {
    const address = activitiesAddress(week, TODAY);

    expect(address).toBe(
      "/asrama/kegiatan?lihat=mingguan&tgl=2026-10-21&dari=2026-10-13",
    );
    const search = Object.fromEntries(
      new URLSearchParams(address.split("?")[1]),
    );
    expect(readActivitiesParams(search, TODAY)).toEqual(week);
  });

  it("leaves out the day it was opened from in that same week, and one that is no day", () => {
    expect(activitiesAddress({ ...week, from: week.day }, TODAY)).toBe(
      "/asrama/kegiatan?lihat=mingguan&tgl=2026-10-21",
    );
    const asked = { lihat: "mingguan", dari: "kemarin" };
    expect(readActivitiesParams(asked, TODAY)).not.toHaveProperty("from");
  });
});
