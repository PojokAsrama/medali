import { describe, expect, it } from "vitest";
import {
  DASHBOARD_DORM_CHOICES,
  dashboardLede,
  dormChoiceWords,
  dormsOfChoice,
  START_DORM_CHOICE,
} from "./dashboard-dorms";

describe("the Asrama choices of Dashboard asrama", () => {
  it("offers Dana Rakca and Cipta Bakti first, then every dorm, Wismantara, Dana Rakca and Cipta Bakti", () => {
    expect(DASHBOARD_DORM_CHOICES.map(dormChoiceWords)).toEqual([
      "Asrama Dana Rakca dan Cipta Bakti",
      "Semua asrama",
      "Asrama Wismantara",
      "Asrama Dana Rakca",
      "Asrama Cipta Bakti",
    ]);
    expect(dormChoiceWords(START_DORM_CHOICE)).toBe(
      "Asrama Dana Rakca dan Cipta Bakti",
    );
  });

  it("counts the dorms each choice stands for, Wismantara for its men and its women", () => {
    expect(dormsOfChoice(START_DORM_CHOICE)).toEqual([
      "dana_rakca",
      "cipta_bakti",
    ]);
    expect(dormsOfChoice("semua")).toEqual([
      "wismantara_putra",
      "wismantara_putri",
      "dana_rakca",
      "cipta_bakti",
    ]);
    expect(dormsOfChoice("wismantara")).toEqual([
      "wismantara_putra",
      "wismantara_putri",
    ]);
    expect(dormsOfChoice("dana_rakca")).toEqual(["dana_rakca"]);
    expect(dormsOfChoice("cipta_bakti")).toEqual(["cipta_bakti"]);
  });
});

describe("dashboardLede", () => {
  it("names the choice under the title, and the three dorms for every dorm", () => {
    expect(dashboardLede(START_DORM_CHOICE)).toBe(
      "Rekap kegiatan dan perizinan penghuni Asrama Dana Rakca dan Cipta Bakti.",
    );
    expect(dashboardLede("dana_rakca")).toBe(
      "Rekap kegiatan dan perizinan penghuni Asrama Dana Rakca.",
    );
    expect(dashboardLede("semua")).toBe(
      "Rekap kegiatan dan perizinan penghuni Asrama Wismantara, Dana Rakca, dan Cipta Bakti.",
    );
  });
});
