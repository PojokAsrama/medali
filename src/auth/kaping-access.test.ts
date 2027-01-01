import { describe, expect, it } from "vitest";
import { hasKapingTabs, may, mayOpenTab, tabsFor } from "./access";
import { ROLE_IDS } from "./role-ids";

describe("the tab Presensi Kaping", () => {
  it("is for the roles that see every team, and no other", () => {
    const openers = ROLE_IDS.filter((role) =>
      mayOpenTab([role], "dorm", "kaping"),
    );

    expect(openers.sort()).toEqual([
      "bam_compliance",
      "bam_kabid_sisfo",
      "dorm_manager",
    ]);
    for (const role of ROLE_IDS) {
      expect(may([role], "view_kaping_schedule")).toBe(openers.includes(role));
    }
  });

  it("opens to a student only while they are Kaping", () => {
    const opens = (isKaping: boolean) =>
      tabsFor(["student"], "dorm", { isKaping }).some(
        (tab) => tab.id === "kaping",
      );

    expect(opens(true)).toBe(true);
    expect(opens(false)).toBe(false);
    expect(hasKapingTabs(["student"], "dorm")).toBe(true);
    expect(hasKapingTabs(["student"], "tasks")).toBe(false);
    expect(hasKapingTabs(["dorm_manager"], "dorm")).toBe(false);
  });

  it("lets only BAM - Kabid Sisfo set the schedule", () => {
    const setters = ROLE_IDS.filter((role) =>
      may([role], "manage_kaping_schedule"),
    );

    expect(setters).toEqual(["bam_kabid_sisfo"]);
  });
});
