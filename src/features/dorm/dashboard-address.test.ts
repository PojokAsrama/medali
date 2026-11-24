import { describe, expect, it } from "vitest";
import { dashboardAddress, sickPageOf } from "./dashboard-address";

describe("dashboardAddress", () => {
  it("leaves out the first page of Kehadiran kegiatan, and names any other", () => {
    expect(dashboardAddress(1)).toBe("/asrama/dash");
    expect(dashboardAddress(3)).toBe("/asrama/dash?hal=3");
  });

  it("names the page of Mahasiswa asrama yang sedang sakit apart, keeping the other", () => {
    expect(dashboardAddress(1, 2)).toBe("/asrama/dash?sakit=2");
    expect(dashboardAddress(3, 2)).toBe("/asrama/dash?hal=3&sakit=2");
    expect(dashboardAddress(3, 1)).toBe("/asrama/dash?hal=3");
  });
});

describe("sickPageOf", () => {
  it("reads the page of Mahasiswa asrama yang sedang sakit, or the first for anything else", () => {
    expect(sickPageOf({ sakit: "4", hal: "2" })).toBe(4);
    expect(sickPageOf({ hal: "2" })).toBe(1);
    expect(sickPageOf({ sakit: "-1" })).toBe(1);
  });
});
