import { describe, expect, it } from "vitest";
import { actionsOf } from "./access";
import { ROLE_IDS } from "./role-ids";
import { ROLES } from "./roles";
import { shortMenuItems, shortTabTitle, usesShortMenu } from "./short-menu";

describe("the short student menu", () => {
  it("is shown to an account holding Mahasiswa only, while the switch is on", () => {
    expect(usesShortMenu(["student"], true)).toBe(true);
    expect(usesShortMenu(["student"], false)).toBe(false);
    expect(usesShortMenu(["student", "bam_kabid_sisfo"], true)).toBe(false);
    expect(usesShortMenu([], true)).toBe(false);
  });

  it("is had by no role but Mahasiswa", () => {
    const withMenu = ROLE_IDS.filter((role) => ROLES[role].shortMenu);
    expect(withMenu).toEqual(["student"]);
  });

  it("gives a resident the five groups, with Lain-lain as one heading", () => {
    expect(shortMenuItems(["student"], true)).toEqual([
      { path: "asrama/pel", title: "Data pelanggaran" },
      { path: "asrama/kegiatan", title: "Presensi" },
      { path: "asrama/izin", title: "Perizinan" },
      { path: "konseling", title: "Kesehatan" },
      { path: "saya", title: "Profil saya", group: "Lain-lain" },
      { path: "kegiatan", title: "Kegiatan karakter", group: "Lain-lain" },
      { path: "penilaian/siku", title: "Penilaian SIKU", group: "Lain-lain" },
      {
        path: "asrama/bersih",
        title: "Pembersihan asrama",
        group: "Lain-lain",
      },
    ]);
  });

  it("leaves the dorm out for a student who does not live in it", () => {
    expect(shortMenuItems(["student"], false).map((item) => item.path)).toEqual(
      ["konseling", "saya", "kegiatan", "penilaian/siku"],
    );
  });

  it("names a dorm tab by its menu item", () => {
    expect(shortTabTitle(["student"], "dorm", "activities", true)).toBe(
      "Presensi",
    );
    expect(shortTabTitle(["student"], "dorm", "cleaning", true)).toBe(
      "Pembersihan asrama",
    );
    expect(
      shortTabTitle(["dorm_manager"], "dorm", "activities", true),
    ).toBeNull();
  });
});

describe("the actions paused with the short menu", () => {
  const paused = [
    "view_own_dorm_attendance",
    "ask_dorm_clarification",
    "fill_floor_attendance",
    "see_own_floor_reasons",
    "view_running_announcements",
  ] as const;

  it("are refused to a student while the switch is on", () => {
    for (const action of paused) {
      expect(actionsOf(ROLES.student, true)).not.toContain(action);
    }
  });

  it("are all given back when the switch is off", () => {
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

describe("the checks themselves", () => {
  it("run with the short menu off, so the rest of the suite proves it changes nothing then", () => {
    expect(usesShortMenu(["student"])).toBe(false);
    expect(shortTabTitle(["student"], "dorm", "activities")).toBeNull();
  });
});
