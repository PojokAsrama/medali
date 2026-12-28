import { describe, expect, it } from "vitest";
import { may, mayOpenTab } from "./access";
import { ROLE_IDS, type RoleId } from "./role-ids";

const VIEWERS: RoleId[] = [
  "student",
  "bam_asset",
  "bam_kabid_sisfo",
  "dorm_manager",
  "head_of_unit",
];
const ALL_DORM_VIEWERS: RoleId[] = [
  "bam_kabid_sisfo",
  "dorm_manager",
  "head_of_unit",
];

describe("the tab Kerusakan aset", () => {
  it.each(ROLE_IDS)("opens for %s only when it may see damage", (role) => {
    const sees = VIEWERS.includes(role);
    expect(mayOpenTab([role], "dorm", "damage")).toBe(sees);
    expect(may([role], "view_dorm_damage")).toBe(sees);
  });

  it.each(ROLE_IDS)("lets %s report only as a student", (role) => {
    expect(may([role], "report_dorm_damage")).toBe(role === "student");
  });

  it.each(ROLE_IDS)("lets %s close a report only as asset staff", (role) => {
    expect(may([role], "repair_dorm_damage")).toBe(role === "bam_asset");
  });

  it.each(ROLE_IDS)("lets %s cancel any report only as Kabid Sisfo", (role) => {
    expect(may([role], "cancel_any_dorm_damage")).toBe(
      role === "bam_kabid_sisfo",
    );
  });

  it.each(ROLE_IDS)("shows %s every dorm only by its right", (role) => {
    expect(may([role], "view_all_dorm_damage")).toBe(
      ALL_DORM_VIEWERS.includes(role),
    );
  });
});
