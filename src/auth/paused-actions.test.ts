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
    "view_running_announcements",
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
    expect(may(["student", "bam_kordum"], "view_own_dorm_attendance")).toBe(
      true,
    );
    expect(may(["student", "bam_kordum"], "fill_floor_attendance")).toBe(true);
  });
});
