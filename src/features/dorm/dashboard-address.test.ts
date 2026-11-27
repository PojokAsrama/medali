import { describe, expect, it } from "vitest";
import { dashboardAddress, dormChoiceOf } from "./dashboard-address";

describe("dashboardAddress", () => {
  it("leaves out the first page of Kehadiran kegiatan, and names any other", () => {
    expect(dashboardAddress(1, "dana_rakca_and_cipta_bakti")).toBe(
      "/asrama/dash",
    );
    expect(dashboardAddress(3, "dana_rakca_and_cipta_bakti")).toBe(
      "/asrama/dash?hal=3",
    );
  });

  it("keeps a chosen dorm other than the start choice", () => {
    expect(dashboardAddress(1, "semua")).toBe("/asrama/dash?asrama=semua");
    expect(dashboardAddress(2, "cipta_bakti")).toBe(
      "/asrama/dash?asrama=cipta_bakti&hal=2",
    );
  });
});

describe("dormChoiceOf", () => {
  it("reads the choice the address holds", () => {
    expect(dormChoiceOf({ asrama: "wismantara" })).toBe("wismantara");
    expect(dormChoiceOf({ asrama: ["semua", "dana_rakca"] })).toBe("semua");
  });

  it("opens on Asrama Dana Rakca dan Cipta Bakti for no choice or one that does not exist", () => {
    for (const asrama of [undefined, "", "wismantara_putra", "SEMUA", "x"]) {
      expect(dormChoiceOf({ asrama })).toBe("dana_rakca_and_cipta_bakti");
    }
  });
});
