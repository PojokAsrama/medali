import { describe, expect, it, vi } from "vitest";
import { actionsOf, hasPausedActions } from "./access";
import { ROLES } from "./roles";

describe("whose actions are paused", () => {
  it("is an account holding Mahasiswa only, while the pause is on", () => {
    expect(hasPausedActions(["student"], true)).toBe(true);
    expect(hasPausedActions(["student"], false)).toBe(false);
    expect(hasPausedActions(["student", "bam_kabid_sisfo"], true)).toBe(false);
    expect(hasPausedActions([], true)).toBe(false);
  });

  it("is nobody in the rest of the checks, so they prove what comes back", () => {
    expect(hasPausedActions(["student"])).toBe(false);
  });
});

describe("the actions paused for students", () => {
  const paused = [
    "view_own_dorm_attendance",
    "ask_dorm_clarification",
    "fill_floor_attendance",
    "see_own_floor_reasons",
    "view_own_dorm_cleaning",
    "send_dorm_cleaning_proof",
  ] as const;

  it("are refused to a student while the pause is on", () => {
    for (const action of paused) {
      expect(actionsOf(ROLES.student, true)).not.toContain(action);
    }
  });

  it("are all given back when the pause is off", () => {
    expect(actionsOf(ROLES.student, false)).toEqual(ROLES.student.actions);
    for (const action of paused) {
      expect(actionsOf(ROLES.student, false)).toContain(action);
    }
  });

  it("leave a student what is not paused, such as asking leave", () => {
    const kept = actionsOf(ROLES.student, true);
    expect(kept).toContain("ask_dorm_leave");
    expect(kept).toContain("send_attendance_photo");
    expect(kept).toContain("view_own_dorm_violations");
  });

  it("change nothing for a role without paused actions", () => {
    expect(actionsOf(ROLES.dorm_manager, true)).toEqual(
      ROLES.dorm_manager.actions,
    );
  });
});

describe("the server with the pause as it is set", () => {
  it("refuses the paused actions to a student only, never to one who also holds another role", async () => {
    vi.doUnmock("@/auth/roles");
    vi.resetModules();
    const { may } = await import("./access");
    const { ACTIONS_PAUSED } = await import("./roles");

    expect(may(["student"], "view_own_dorm_attendance")).toBe(!ACTIONS_PAUSED);
    expect(may(["student"], "fill_floor_attendance")).toBe(!ACTIONS_PAUSED);
    expect(may(["student"], "ask_dorm_leave")).toBe(true);
    expect(may(["student"], "view_running_announcements")).toBe(true);
    expect(may(["student", "bam_kordum"], "view_own_dorm_attendance")).toBe(
      true,
    );
    expect(may(["student", "bam_kordum"], "fill_floor_attendance")).toBe(true);
  });

  it("closes Pembersihan asrama to a student only, and gives it back with the pause off", async () => {
    vi.doUnmock("@/auth/roles");
    vi.resetModules();
    const { mayOpenTab, tabsFor } = await import("./access");
    const { ACTIONS_PAUSED } = await import("./roles");

    const cleaning = ACTIONS_PAUSED ? [] : ["cleaning"];
    expect(tabsFor(["student"], "dorm").map((tab) => tab.id)).toEqual([
      "activities",
      "leave",
      ...cleaning,
      "violations",
      "damage",
    ]);
    expect(mayOpenTab(["student"], "dorm", "cleaning")).toBe(!ACTIONS_PAUSED);
    expect(mayOpenTab(["dorm_manager"], "dorm", "cleaning")).toBe(true);
    expect(mayOpenTab(["student", "bam_kordum"], "dorm", "cleaning")).toBe(
      true,
    );
  });
});

describe("what a floor switched on gives back", () => {
  it("is the tab Pembersihan asrama, only to a student who lives on it", async () => {
    vi.doUnmock("@/auth/roles");
    vi.resetModules();
    const { hasFloorSwitchTabs, tabsFor } = await import("./access");
    const { ACTIONS_PAUSED } = await import("./roles");
    const opens = (isFloorOpen: boolean) =>
      tabsFor(["student"], "dorm", { isFloorOpen }).some(
        (tab) => tab.id === "cleaning",
      );

    expect(opens(true)).toBe(true);
    expect(opens(false)).toBe(!ACTIONS_PAUSED);
    expect(hasFloorSwitchTabs(["student"], "dorm")).toBe(ACTIONS_PAUSED);
    expect(hasFloorSwitchTabs(["student"], "tasks")).toBe(false);
    expect(hasFloorSwitchTabs(["dorm_manager"], "dorm")).toBe(false);
  });

  it("is the attendance and the cleaning of the floor to a student, nothing else paused", async () => {
    vi.doUnmock("@/auth/roles");
    vi.resetModules();
    const { may, mayWhereFloorIsOpen } = await import("./access");
    const { ACTIONS_PAUSED, ROLES: set } = await import("./roles");

    expect(set.student.floorSwitchActions).toEqual([
      "view_own_dorm_attendance",
      "fill_floor_attendance",
      "view_own_dorm_cleaning",
      "send_dorm_cleaning_proof",
    ]);
    expect(mayWhereFloorIsOpen(["student"], "fill_floor_attendance")).toBe(
      true,
    );
    expect(mayWhereFloorIsOpen(["student"], "see_own_floor_reasons")).toBe(
      may(["student"], "see_own_floor_reasons"),
    );
    expect(mayWhereFloorIsOpen(["student"], "ask_dorm_clarification")).toBe(
      !ACTIONS_PAUSED,
    );
    expect(mayWhereFloorIsOpen(["mentor"], "fill_floor_attendance")).toBe(
      false,
    );
  });
});
