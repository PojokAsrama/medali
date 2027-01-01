import { describe, expect, it } from "vitest";
import { RELIGIONS, type Religion } from "@/religions";
import {
  type AccountForAccess,
  dormReachForAction,
  firstPageFor,
  may,
  mayOpenPage,
  mayOpenTab,
  needsDormResident,
  officerGroupsOf,
  pagesFor,
  pagesForAccount,
  rowLimitForAction,
  rowLimitForPage,
  rowLimitForTab,
  tabsFor,
  worshipReachOf,
} from "./access";
import { BAM_ROLES, isBamRole } from "./bam-roles";
import { PAGES } from "./pages";
import { ROLE_IDS, type RoleId } from "./role-ids";
import { ACTION_TITLES, ACTIONS, type Action, ROLES } from "./roles";

function paths(items: readonly { path: string }[]): string[] {
  return items.map((item) => item.path);
}

const KEROHANIAN_ROLES = [
  "bam_spiritual",
  "bam_spiritual_protestant",
  "bam_spiritual_catholic",
  "bam_spiritual_hindu_buddhist",
] as const satisfies readonly RoleId[];

/** The BAM roles of the dorm activities: all but Aset & Logistik. */
const BAM_ACTIVITY_ROLES = BAM_ROLES.filter((role) => role !== "bam_asset");

describe("may", () => {
  it("lets Kepala Unit manage users", () => {
    expect(may(["head_of_unit"], "manage_users")).toBe(true);
  });

  it("refuses every other role to manage users", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    for (const role of others) {
      expect(may([role], "manage_users")).toBe(false);
    }
  });

  it("lets only Kepala Unit and Pengelola Asrama manage BAM roles", () => {
    const managers = ROLE_IDS.filter((role) => may([role], "manage_bam_roles"));
    expect(managers).toEqual(["head_of_unit", "dorm_manager"]);
  });

  it("opens Peran BAM to Pengelola Asrama only, without the staff accounts", () => {
    const openers = ROLE_IDS.filter((role) =>
      mayOpenTab([role], "settings", "bam_roles"),
    );
    expect(openers).toEqual(["dorm_manager"]);
    expect(mayOpenTab(["dorm_manager"], "settings", "users")).toBe(false);
    // Pengaturan still opens on its first tab, as before.
    expect(paths(tabsFor(["dorm_manager"], "settings"))).toEqual([
      "mahasiswa",
      "bam",
    ]);
  });

  it("lets only Kepala Unit and Pegawai UPK manage the posters of Pengumuman", () => {
    const managers = ROLE_IDS.filter((role) =>
      may([role], "manage_announcements"),
    );
    expect(managers).toEqual(["head_of_unit", "upk_staff"]);
    for (const role of ROLE_IDS) {
      expect(mayOpenPage([role], "announcements")).toBe(
        managers.includes(role),
      );
    }
  });

  it("shows the running posters to Mahasiswa only", () => {
    const readers = ROLE_IDS.filter((role) =>
      may([role], "view_running_announcements"),
    );
    expect(readers).toEqual(["student"]);
  });

  it("lets Mahasiswa only turn notifications on for their phone", () => {
    const receivers = ROLE_IDS.filter((role) =>
      may([role], "receive_own_notifications"),
    );
    expect(receivers).toEqual(["student"]);
  });

  const studentInputRoles: RoleId[] = [
    "head_of_unit",
    "upk_staff",
    "dorm_manager",
  ];

  it.each(studentInputRoles)("lets %s input new students", (role) => {
    expect(may([role], "input_new_students")).toBe(true);
  });

  it("refuses every other role to input new students", () => {
    const others = ROLE_IDS.filter((role) => !studentInputRoles.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - studentInputRoles.length);
    for (const role of others) {
      expect(may([role], "input_new_students")).toBe(false);
    }
  });

  it("gives the right to input new students to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "input_new_students")).toBe(
        mayOpenTab([role], "settings", "new_students"),
      );
    }
  });

  const curriculumRoles: RoleId[] = ["head_of_unit", "upk_staff"];

  it.each(curriculumRoles)("lets %s change the curriculum", (role) => {
    expect(may([role], "change_curriculum")).toBe(true);
  });

  it("refuses every other role to change the curriculum", () => {
    const others = ROLE_IDS.filter((role) => !curriculumRoles.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - curriculumRoles.length);
    for (const role of others) {
      expect(may([role], "change_curriculum")).toBe(false);
    }
  });

  it("lets every role that may change the curriculum open Kurikulum", () => {
    for (const role of curriculumRoles) {
      expect(mayOpenPage([role], "curriculum")).toBe(true);
    }
  });

  const activityRoles: RoleId[] = ["head_of_unit", "upk_staff"];

  it.each(activityRoles)("lets %s manage activities", (role) => {
    expect(may([role], "manage_activities")).toBe(true);
  });

  it("refuses every other role to manage activities", () => {
    const others = ROLE_IDS.filter((role) => !activityRoles.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - activityRoles.length);
    for (const role of others) {
      expect(may([role], "manage_activities")).toBe(false);
    }
  });

  it("lets every role that may manage activities open Kurikulum", () => {
    for (const role of activityRoles) {
      expect(mayOpenPage([role], "curriculum")).toBe(true);
    }
  });

  // Kurikulum shows how often each activity is scheduled, campus-wide.
  const curriculumReaders: RoleId[] = [
    "head_of_unit",
    "upk_staff",
    "director",
    "head_of_program",
    "mentor",
  ];

  it.each(curriculumReaders)("lets %s open Kurikulum", (role) => {
    expect(mayOpenPage([role], "curriculum")).toBe(true);
  });

  it("refuses Kurikulum to every other role", () => {
    const others = ROLE_IDS.filter((role) => !curriculumReaders.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - curriculumReaders.length);
    for (const role of others) {
      expect(mayOpenPage([role], "curriculum")).toBe(false);
    }
  });

  it("lets Kepala Unit set the academic periods", () => {
    expect(may(["head_of_unit"], "set_academic_periods")).toBe(true);
  });

  it("refuses every other role to set the academic periods", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "set_academic_periods")).toBe(false);
    }
  });

  it("gives the right to set the academic periods to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "set_academic_periods")).toBe(
        mayOpenTab([role], "settings", "academic_periods"),
      );
    }
  });

  it("lets Kepala Unit close a semester", () => {
    expect(may(["head_of_unit"], "close_semesters")).toBe(true);
  });

  it("refuses every other role to close a semester", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "close_semesters")).toBe(false);
    }
  });

  it("lets every role that may close a semester open Periode akademik", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "close_semesters")) continue;
      expect(mayOpenTab([role], "settings", "academic_periods")).toBe(true);
    }
  });

  it("lets Kepala Unit manage the proof files", () => {
    expect(may(["head_of_unit"], "manage_proof_files")).toBe(true);
    expect(mayOpenTab(["head_of_unit"], "settings", "proof_files")).toBe(true);
  });

  it("refuses every other role to manage the proof files", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "manage_proof_files")).toBe(false);
      expect(mayOpenTab([role], "settings", "proof_files")).toBe(false);
    }
  });

  const roomViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_household",
  ];

  it.each(roomViewers)("lets %s see the dorm rooms", (role) => {
    expect(may([role], "view_dorm_rooms")).toBe(true);
  });

  it("refuses every other role to see the dorm rooms", () => {
    const others = ROLE_IDS.filter((role) => !roomViewers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - roomViewers.length);
    for (const role of others) {
      expect(may([role], "view_dorm_rooms")).toBe(false);
    }
  });

  it.each(["student", "mentor", "bam_compliance"] as const)(
    "refuses %s to see the dorm rooms",
    (role) => {
      expect(may([role], "view_dorm_rooms")).toBe(false);
      expect(mayOpenTab([role], "dorm", "rooms")).toBe(false);
    },
  );

  it("gives the right to see the dorm rooms to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_dorm_rooms")).toBe(
        mayOpenTab([role], "dorm", "rooms"),
      );
    }
  });

  const roomManagers: RoleId[] = ["dorm_manager", "bam_household"];

  it.each(roomManagers)("lets %s manage the dorm rooms", (role) => {
    expect(may([role], "manage_dorm_rooms")).toBe(true);
  });

  it("refuses every other role to manage the dorm rooms", () => {
    const others = ROLE_IDS.filter((role) => !roomManagers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - roomManagers.length);
    for (const role of others) {
      expect(may([role], "manage_dorm_rooms")).toBe(false);
    }
  });

  it("lets every role that may manage the dorm rooms see them", () => {
    for (const role of roomManagers) {
      expect(may([role], "view_dorm_rooms")).toBe(true);
    }
  });

  it("lets dorm_manager add residents and make students Non asrama by hand", () => {
    expect(may(["dorm_manager"], "set_dorm_residents")).toBe(true);
  });

  it("refuses every other role to set dorm residents by hand", () => {
    const others = ROLE_IDS.filter((role) => role !== "dorm_manager");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "set_dorm_residents")).toBe(false);
    }
  });

  it.each(["bam_household", "bam_bphk", "head_of_unit"] as const)(
    "refuses %s to set dorm residents by hand",
    (role) => {
      expect(may([role], "set_dorm_residents")).toBe(false);
    },
  );

  const companionViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
  ];

  it.each(companionViewers)("lets %s see the kakak pendamping", (role) => {
    expect(may([role], "view_dorm_companions")).toBe(true);
  });

  it("refuses every other role to see the kakak pendamping", () => {
    const others = ROLE_IDS.filter((role) => !companionViewers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - companionViewers.length);
    for (const role of others) {
      expect(may([role], "view_dorm_companions")).toBe(false);
    }
  });

  it.each(["student", "mentor", "bam_compliance", "bam_household"] as const)(
    "refuses %s to see the kakak pendamping",
    (role) => {
      expect(may([role], "view_dorm_companions")).toBe(false);
      expect(mayOpenTab([role], "dorm", "companions")).toBe(false);
    },
  );

  it("gives the right to see the kakak pendamping to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_dorm_companions")).toBe(
        mayOpenTab([role], "dorm", "companions"),
      );
    }
  });

  it("lets dorm_manager manage the kakak pendamping", () => {
    expect(may(["dorm_manager"], "manage_dorm_companions")).toBe(true);
  });

  it("refuses every other role to manage the kakak pendamping", () => {
    const others = ROLE_IDS.filter((role) => role !== "dorm_manager");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "manage_dorm_companions")).toBe(false);
    }
  });

  it.each(["head_of_unit", "bam_household"] as const)(
    "refuses %s to manage the kakak pendamping",
    (role) => {
      expect(may([role], "manage_dorm_companions")).toBe(false);
    },
  );

  const cleaningViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_household",
  ];

  it.each(cleaningViewers)("lets %s see Pembersihan asrama", (role) => {
    expect(may([role], "view_dorm_cleaning")).toBe(true);
    expect(mayOpenTab([role], "dorm", "cleaning")).toBe(true);
  });

  it("refuses every other role to see Pembersihan asrama", () => {
    const others = ROLE_IDS.filter((role) => !cleaningViewers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - cleaningViewers.length);
    for (const role of others) {
      expect(may([role], "view_dorm_cleaning")).toBe(false);
    }
  });

  it.each(["bam_compliance", "mentor"] as const)(
    "refuses %s Pembersihan asrama and its tab",
    (role) => {
      expect(may([role], "view_dorm_cleaning")).toBe(false);
      expect(may([role], "view_own_dorm_cleaning")).toBe(false);
      expect(mayOpenTab([role], "dorm", "cleaning")).toBe(false);
    },
  );

  const cleaningManagers: RoleId[] = [
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_household",
  ];

  it.each(cleaningManagers)(
    "lets %s manage the cleaning places and duties",
    (role) => {
      expect(may([role], "manage_dorm_cleaning")).toBe(true);
    },
  );

  it("refuses every other role to manage the cleaning places and duties", () => {
    const others = ROLE_IDS.filter((role) => !cleaningManagers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - cleaningManagers.length);
    for (const role of others) {
      expect(may([role], "manage_dorm_cleaning")).toBe(false);
    }
  });

  it.each(["head_of_unit", "director", "head_of_program", "student"] as const)(
    "refuses %s to manage the cleaning places and duties",
    (role) => {
      expect(may([role], "manage_dorm_cleaning")).toBe(false);
    },
  );

  it("lets Mahasiswa see their own room's cleaning duties, and no one else's", () => {
    expect(may(["student"], "view_own_dorm_cleaning")).toBe(true);
    expect(may(["student"], "view_dorm_cleaning")).toBe(false);
    expect(needsDormResident(["student"], "dorm")).toBe(true);
    const others = ROLE_IDS.filter((role) => role !== "student");
    for (const role of others) {
      expect(may([role], "view_own_dorm_cleaning")).toBe(false);
    }
  });

  const cleaningJudges: RoleId[] = [
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_household",
  ];

  it.each(cleaningJudges)("lets %s judge a cleaning duty", (role) => {
    expect(may([role], "judge_dorm_cleaning")).toBe(true);
  });

  it("refuses every other role to judge a cleaning duty, Pengelola Asrama, BAM - KI and the read-only roles among them", () => {
    const others = ROLE_IDS.filter((role) => !cleaningJudges.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "dorm_manager",
        "bam_compliance",
        "head_of_unit",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "judge_dorm_cleaning")).toBe(false);
    }
  });

  it("lets Pengelola Asrama validate or send back a cleaning judgement", () => {
    expect(may(["dorm_manager"], "validate_dorm_cleaning")).toBe(true);
  });

  it("refuses every other role to validate a cleaning judgement, the BAM roles and the read-only roles among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "dorm_manager");
    expect(others).toEqual(
      expect.arrayContaining([
        ...BAM_ROLES,
        "head_of_unit",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "validate_dorm_cleaning")).toBe(false);
    }
  });

  it("gives the rights to judge and to validate cleaning only to roles that see it", () => {
    for (const role of ROLE_IDS) {
      for (const right of [
        "judge_dorm_cleaning",
        "validate_dorm_cleaning",
      ] as const) {
        if (!may([role], right)) continue;
        expect(may([role], "view_dorm_cleaning")).toBe(true);
      }
    }
  });

  it("lets Mahasiswa send proof of their own room's cleaning, and no one else", () => {
    expect(may(["student"], "send_dorm_cleaning_proof")).toBe(true);
    expect(ACTION_TITLES.send_dorm_cleaning_proof).toBe(
      "Mengirim bukti pembersihan kamar sendiri",
    );
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["dorm_manager", "bam_household", "bam_bphk"]),
    );
    for (const role of others) {
      expect(may([role], "send_dorm_cleaning_proof")).toBe(false);
    }
  });

  it.each(cleaningViewers)("lets %s see the cleaning photos", (role) => {
    expect(may([role], "view_dorm_cleaning_photos")).toBe(true);
  });

  it("refuses every other role to see the cleaning photos, Mahasiswa and BAM - KI among them", () => {
    const others = ROLE_IDS.filter((role) => !cleaningViewers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["student", "bam_compliance", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_cleaning_photos")).toBe(false);
    }
  });

  it("lets only BAM - BPHK and BAM - Kabid Sisfo set the cleaning proof hours", () => {
    const setters: RoleId[] = ["bam_bphk", "bam_kabid_sisfo"];
    for (const role of setters) {
      expect(may([role], "manage_cleaning_proof_hours")).toBe(true);
    }
    const others = ROLE_IDS.filter((role) => !setters.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["dorm_manager", "bam_household", "student"]),
    );
    for (const role of others) {
      expect(may([role], "manage_cleaning_proof_hours")).toBe(false);
    }
    expect(ACTION_TITLES.manage_cleaning_proof_hours).toBe(
      "Mengatur jam kirim bukti pembersihan asrama",
    );
  });

  it("gives a right to read cleaning to every role with the tab Pembersihan asrama", () => {
    for (const role of ROLE_IDS) {
      const reads =
        may([role], "view_dorm_cleaning") ||
        may([role], "view_own_dorm_cleaning");
      expect(reads).toBe(mayOpenTab([role], "dorm", "cleaning"));
    }
  });

  const activityViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "dorm_manager",
    ...BAM_ACTIVITY_ROLES,
  ];

  it.each(activityViewers)(
    "lets %s see the schedule of the dorm activities",
    (role) => {
      expect(may([role], "view_dorm_activities")).toBe(true);
      expect(mayOpenTab([role], "dorm", "activities")).toBe(true);
    },
  );

  it("refuses every other role to see the schedule of the dorm activities", () => {
    const others = ROLE_IDS.filter((role) => !activityViewers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - activityViewers.length);
    for (const role of others) {
      expect(may([role], "view_dorm_activities")).toBe(false);
    }
  });

  it.each(["mentor", "upk_staff", "counsellor"] as const)(
    "refuses %s the tab Kegiatan asrama and both ways to see the dorm activities",
    (role) => {
      expect(mayOpenTab([role], "dorm", "activities")).toBe(false);
      expect(may([role], "view_dorm_activities")).toBe(false);
      expect(may([role], "view_own_dorm_activities")).toBe(false);
    },
  );

  it("lets Mahasiswa see the dorm activities as a resident only, on a page that asks them to live in the dorm", () => {
    expect(may(["student"], "view_own_dorm_activities")).toBe(true);
    expect(may(["student"], "view_dorm_activities")).toBe(false);
    expect(mayOpenTab(["student"], "dorm", "activities")).toBe(true);
    expect(needsDormResident(["student"], "dorm")).toBe(true);
  });

  it("refuses every other role to see the dorm activities as a resident", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "view_own_dorm_activities")).toBe(false);
    }
  });

  it("gives a way to see the dorm activities to every role with the tab Kegiatan asrama, and to no other", () => {
    for (const role of ROLE_IDS) {
      const sees =
        may([role], "view_dorm_activities") ||
        may([role], "view_own_dorm_activities");

      expect(sees).toBe(mayOpenTab([role], "dorm", "activities"));
    }
  });

  it.each(["dorm_manager", "bam_bphk", "bam_kabid_sisfo"] as const)(
    "lets %s remove the dorm activities and mark days without them",
    (role) => {
      expect(may([role], "manage_dorm_activities")).toBe(true);
      expect(may([role], "view_dorm_activities")).toBe(true);
    },
  );

  it("refuses every other role to remove the dorm activities and mark days without them", () => {
    const allowed: RoleId[] = ["dorm_manager", "bam_bphk", "bam_kabid_sisfo"];
    const others = ROLE_IDS.filter((role) => !allowed.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - 3);
    for (const role of others) {
      expect(may([role], "manage_dorm_activities")).toBe(false);
    }
  });

  it.each([
    "head_of_unit",
    "student",
    ...BAM_ROLES.filter(
      (role) => role !== "bam_bphk" && role !== "bam_kabid_sisfo",
    ),
  ] as const)(
    "refuses %s to remove the dorm activities and mark days without them",
    (role) => {
      expect(may([role], "manage_dorm_activities")).toBe(false);
    },
  );

  it("names the right to remove the dorm activities by what it allows", () => {
    expect(ACTION_TITLES.manage_dorm_activities).toBe(
      "Menghapus kegiatan asrama dan menandai hari tanpa kegiatan",
    );
  });

  it.each(["dorm_manager", "bam_bphk", "bam_kabid_sisfo"] as const)(
    "lets %s add and change the dorm activities",
    (role) => {
      expect(may([role], "edit_dorm_activities")).toBe(true);
    },
  );

  it("refuses every other role to add and change the dorm activities", () => {
    const allowed: RoleId[] = ["dorm_manager", "bam_bphk", "bam_kabid_sisfo"];
    const others = ROLE_IDS.filter((role) => !allowed.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - 3);
    for (const role of others) {
      expect(may([role], "edit_dorm_activities")).toBe(false);
    }
  });

  it.each(BAM_ACTIVITY_ROLES)(
    "lets %s count and announce the attendance at the dorm activities, and see it",
    (role) => {
      expect(may([role], "count_dorm_attendance")).toBe(true);
      expect(may([role], "view_dorm_attendance")).toBe(true);
    },
  );

  it("refuses every other role to count the attendance at the dorm activities", () => {
    const others = ROLE_IDS.filter(
      (role) => !isBamRole(role) || role === "bam_asset",
    );
    expect(others.length).toBe(ROLE_IDS.length - BAM_ACTIVITY_ROLES.length);
    for (const role of others) {
      expect(may([role], "count_dorm_attendance")).toBe(false);
    }
  });

  it.each(["dorm_manager", "head_of_unit", "director", "student"] as const)(
    "refuses %s to count the attendance at the dorm activities",
    (role) => {
      expect(may([role], "count_dorm_attendance")).toBe(false);
    },
  );

  it.each(activityViewers)(
    "lets %s see the attendance at the dorm activities",
    (role) => {
      expect(may([role], "view_dorm_attendance")).toBe(true);
    },
  );

  it("refuses every other role to see the attendance at the dorm activities", () => {
    const others = ROLE_IDS.filter((role) => !activityViewers.includes(role));
    for (const role of others) {
      expect(may([role], "view_dorm_attendance")).toBe(false);
    }
  });

  it("gives the right to see the attendance to exactly the roles that see the schedule", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_dorm_attendance")).toBe(
        may([role], "view_dorm_activities"),
      );
    }
  });

  it("lets Mahasiswa see their own attendance at the dorm activities only", () => {
    expect(may(["student"], "view_own_dorm_attendance")).toBe(true);
    expect(may(["student"], "view_dorm_attendance")).toBe(false);
    expect(may(["student"], "count_dorm_attendance")).toBe(false);
  });

  it("lets Mahasiswa fill the attendance of a floor, which only a floor commander room then allows", () => {
    expect(may(["student"], "fill_floor_attendance")).toBe(true);
  });

  it("refuses every other role to fill the attendance of a floor, the BAM roles among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "fill_floor_attendance")).toBe(false);
    }
  });

  const commanderViewers: RoleId[] = [...BAM_ACTIVITY_ROLES, "dorm_manager"];

  it.each(commanderViewers)(
    "lets %s see the floor commander rooms on Kegiatan asrama",
    (role) => {
      expect(may([role], "view_floor_commanders")).toBe(true);
    },
  );

  const commanderChangers: RoleId[] = [
    "bam_kabid_sisfo",
    "bam_kordum",
    "dorm_manager",
  ];

  it.each(commanderChangers)(
    "lets %s change the commander room of a floor",
    (role) => {
      expect(may([role], "change_floor_commanders")).toBe(true);
      expect(may([role], "view_floor_commanders")).toBe(true);
    },
  );

  it("refuses every other role to change a commander room, BAM - BPHK and Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => !commanderChangers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_health",
        "head_of_unit",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "change_floor_commanders")).toBe(false);
    }
  });

  it("lets only BAM - Kabid Sisfo remove a dorm activity with its history", () => {
    expect(may(["bam_kabid_sisfo"], "erase_dorm_activities")).toBe(true);
    for (const role of ROLE_IDS.filter((one) => one !== "bam_kabid_sisfo")) {
      expect(may([role], "erase_dorm_activities")).toBe(false);
    }
    for (const role of [
      "bam_bphk",
      "dorm_manager",
      "bam_compliance",
    ] as const) {
      expect(may([role], "erase_dorm_activities")).toBe(false);
    }
  });

  const anyFloorFillers: RoleId[] = [
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_kordum",
    "dorm_manager",
  ];

  it.each(anyFloorFillers)(
    "lets %s fill the attendance of any floor",
    (role) => {
      expect(may([role], "fill_any_floor")).toBe(true);
    },
  );

  it("refuses every other role to fill the attendance of any floor, the other BAM roles, Kepala Unit and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !anyFloorFillers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_compliance",
        "bam_health",
        "head_of_unit",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "fill_any_floor")).toBe(false);
    }
  });

  const worshipFillers: RoleId[] = [
    ...KEROHANIAN_ROLES,
    "bam_kabid_sisfo",
    "dorm_manager",
  ];

  it.each(worshipFillers)(
    "lets %s fill the worship attendance of any floor",
    (role) => {
      expect(may([role], "fill_worship_attendance")).toBe(true);
    },
  );

  it("refuses every other role to fill the worship attendance of a floor, BAM - BPHK, BAM - Kordum and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !worshipFillers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["bam_bphk", "bam_kordum", "student"]),
    );
    for (const role of others) {
      expect(may([role], "fill_worship_attendance")).toBe(false);
    }
  });

  const reasonSeers: RoleId[] = [
    "bam_health",
    "bam_kabid_sisfo",
    "bam_kordum",
    "bam_spiritual",
    "dorm_manager",
  ];

  it.each(reasonSeers)(
    "lets %s see and choose Haid and Mandi wajib on Presensi lantai",
    (role) => {
      expect(may([role], "see_floor_reasons")).toBe(true);
    },
  );

  it("refuses every other role Haid and Mandi wajib on any floor, BAM - BPHK, the other three BAM - Kerohanian and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !reasonSeers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_compliance",
        "bam_spiritual_protestant",
        "bam_spiritual_catholic",
        "bam_spiritual_hindu_buddhist",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "see_floor_reasons")).toBe(false);
    }
  });

  it("lets a student see Haid and Mandi wajib only of the floor they command, and no other role that way", () => {
    expect(may(["student"], "see_own_floor_reasons")).toBe(true);
    for (const role of ROLE_IDS.filter((one) => one !== "student")) {
      expect(may([role], "see_own_floor_reasons")).toBe(false);
    }
  });

  it("refuses every other role the floor commander rooms, Kepala Unit and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !commanderViewers.includes(role));
    expect(others).toEqual(expect.arrayContaining(["head_of_unit", "student"]));
    for (const role of others) {
      expect(may([role], "view_floor_commanders")).toBe(false);
    }
  });

  it("refuses every other role to see attendance at the dorm activities as a resident", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "view_own_dorm_attendance")).toBe(false);
    }
  });

  const leaveViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
  ];

  it.each(leaveViewers)(
    "lets %s see the dorm leave requests on Perizinan asrama",
    (role) => {
      expect(may([role], "view_dorm_leave")).toBe(true);
      expect(mayOpenTab([role], "dorm", "leave")).toBe(true);
    },
  );

  it("refuses every other role to see the dorm leave requests, the other BAM roles and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !leaveViewers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["bam_compliance", "bam_health", "student"]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_leave")).toBe(false);
    }
  });

  it("lets Pengelola Asrama approve and reject dorm leave", () => {
    expect(may(["dorm_manager"], "decide_dorm_leave")).toBe(true);
  });

  it("refuses every other role to approve and reject dorm leave, BAM - BPHK and Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "dorm_manager");
    expect(others).toEqual(
      expect.arrayContaining(["bam_bphk", "head_of_unit", "student"]),
    );
    for (const role of others) {
      expect(may([role], "decide_dorm_leave")).toBe(false);
    }
  });

  it("lets BAM - KI review every dorm leave request on Perizinan asrama", () => {
    expect(may(["bam_compliance"], "review_dorm_leave")).toBe(true);
    expect(mayOpenTab(["bam_compliance"], "dorm", "leave")).toBe(true);
  });

  it("refuses every other role to review dorm leave, Pengelola Asrama, BAM - BPHK and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "bam_compliance");
    expect(others).toEqual(
      expect.arrayContaining(["dorm_manager", "bam_bphk", "student"]),
    );
    for (const role of others) {
      expect(may([role], "review_dorm_leave")).toBe(false);
    }
  });

  it("lets BAM - Kesehatan read and review the sick leave requests on Perizinan asrama", () => {
    expect(may(["bam_health"], "review_sick_dorm_leave")).toBe(true);
    expect(mayOpenTab(["bam_health"], "dorm", "leave")).toBe(true);
  });

  it("refuses every other role the review of sick leave alone, BAM - KI and Pengelola Asrama among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "bam_health");
    expect(others).toEqual(
      expect.arrayContaining(["bam_compliance", "dorm_manager", "student"]),
    );
    for (const role of others) {
      expect(may([role], "review_sick_dorm_leave")).toBe(false);
    }
  });

  it("lets BAM - KI and BAM - Kabid Sisfo extend dorm leave, and no other role", () => {
    const extenders: RoleId[] = ["bam_compliance", "bam_kabid_sisfo"];
    for (const role of ROLE_IDS) {
      expect(may([role], "extend_dorm_leave")).toBe(extenders.includes(role));
    }
  });

  it("lets BAM - Kesehatan extend sick leave alone, and no other role", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "extend_sick_dorm_leave")).toBe(role === "bam_health");
    }
  });

  it("opens Tugas saya to Pengelola Asrama", () => {
    expect(mayOpenPage(["dorm_manager"], "tasks")).toBe(true);
  });

  it("refuses Tugas saya to every other role, BAM - BPHK and Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "dorm_manager");
    expect(others).toEqual(
      expect.arrayContaining(["bam_bphk", "head_of_unit", "student"]),
    );
    for (const role of others) {
      expect(mayOpenPage([role], "tasks")).toBe(false);
    }
  });

  const sikuReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
    "assessor",
  ];

  it.each(sikuReaders)("lets %s read Penilaian SIKU", (role) => {
    expect(may([role], "view_siku")).toBe(true);
    expect(mayOpenTab([role], "assessment", "siku")).toBe(true);
  });

  it("refuses every other role to read Penilaian SIKU of other students, Mahasiswa and Konselor among them", () => {
    const others = ROLE_IDS.filter((role) => !sikuReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["student", "counsellor", "upk_staff"]),
    );
    for (const role of others) {
      expect(may([role], "view_siku")).toBe(false);
    }
  });

  it.each(["head_of_unit", "assessor"] as const)(
    "lets %s add and cancel SIKU entries, with the right Penilaian SIKU",
    (role) => {
      expect(may([role], "adjust_siku")).toBe(true);
    },
  );

  it("refuses every other role to add or cancel SIKU entries, Pengasuh, Direktur and Mahasiswa among them", () => {
    const enterers: RoleId[] = ["head_of_unit", "assessor"];
    const others = ROLE_IDS.filter((role) => !enterers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["mentor", "director", "student"]),
    );
    for (const role of others) {
      expect(may([role], "adjust_siku")).toBe(false);
    }
  });

  it("lets Mahasiswa read only their own SIKU, and no other role", () => {
    expect(may(["student"], "view_own_siku")).toBe(true);
    expect(may(["student"], "view_siku")).toBe(false);
    expect(tabsFor(["student"], "assessment").map((tab) => tab.id)).toEqual([
      "siku",
    ]);
    for (const role of ROLE_IDS.filter((each) => each !== "student")) {
      expect(may([role], "view_own_siku")).toBe(false);
    }
  });

  it("gives a way to read SIKU to every role with the tab Penilaian SIKU, and to no other", () => {
    for (const role of ROLE_IDS) {
      const reads = may([role], "view_siku") || may([role], "view_own_siku");

      expect(reads).toBe(mayOpenTab([role], "assessment", "siku"));
    }
  });

  it("lets Mahasiswa ask for a SIKU gain with proof photos, on Penilaian SIKU, and no other role", () => {
    expect(may(["student"], "ask_siku_addition")).toBe(true);
    expect(mayOpenTab(["student"], "assessment", "siku")).toBe(true);
    expect(ACTION_TITLES.ask_siku_addition).toBe(
      "Ajukan penambahan SIKU dengan foto bukti",
    );
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["assessor", "head_of_unit", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "ask_siku_addition")).toBe(false);
    }
  });

  it.each(["head_of_unit", "assessor"] as const)(
    "lets %s approve and reject requests for a SIKU gain, on Penilaian SIKU",
    (role) => {
      expect(may([role], "decide_siku_additions")).toBe(true);
      expect(mayOpenTab([role], "assessment", "siku")).toBe(true);
    },
  );

  it("refuses every other role to decide requests for a SIKU gain, Pengasuh, Direktur, Ketua Program Studi and Mahasiswa among them", () => {
    expect(ACTION_TITLES.decide_siku_additions).toBe(
      "Persetujuan pengajuan penambahan SIKU",
    );
    const deciders: RoleId[] = ["head_of_unit", "assessor"];
    const others = ROLE_IDS.filter((role) => !deciders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "mentor",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "decide_siku_additions")).toBe(false);
    }
  });

  it.each(["head_of_unit", "assessor"] as const)(
    "lets %s upload SKPM data, remove an upload and set the conversion, on Data SKPM",
    (role) => {
      expect(may([role], "upload_skpm")).toBe(true);
      expect(mayOpenTab([role], "assessment", "skpm")).toBe(true);
    },
  );

  it("refuses every other role to upload SKPM data, Pengasuh, Direktur, Ketua Program Studi and Mahasiswa among them", () => {
    expect(ACTION_TITLES.upload_skpm).toBe("Unggah data SKPM");
    const uploaders: RoleId[] = ["head_of_unit", "assessor"];
    const others = ROLE_IDS.filter((role) => !uploaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "mentor",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "upload_skpm")).toBe(false);
    }
  });

  it("opens Data SKPM to Direktur, Ketua Program Studi and Pengasuh to read, and not to Mahasiswa", () => {
    for (const role of ["director", "head_of_program", "mentor"] as const) {
      expect(mayOpenTab([role], "assessment", "skpm")).toBe(true);
    }
    expect(mayOpenTab(["student"], "assessment", "skpm")).toBe(false);
  });

  it.each(["head_of_unit", "assessor"] as const)(
    "lets %s enter a character assessment, on Asesmen karakter",
    (role) => {
      expect(may([role], "assess_character")).toBe(true);
      expect(mayOpenTab([role], "assessment", "character_test")).toBe(true);
    },
  );

  it("refuses every other role to enter a character assessment, Pengasuh, Direktur, Ketua Program Studi and Mahasiswa among them", () => {
    expect(ACTION_TITLES.assess_character).toBe("Asesmen karakter");
    const assessors: RoleId[] = ["head_of_unit", "assessor"];
    const others = ROLE_IDS.filter((role) => !assessors.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "mentor",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "assess_character")).toBe(false);
    }
  });

  it("lets Penilai Mahasiswa alone call a student for counselling from Asesmen karakter and read how those calls stand", () => {
    expect(ACTION_TITLES.call_counselling_from_assessment).toBe(
      "Panggil konseling dari asesmen: memanggil mahasiswa yang teridentifikasi perlu pembinaan untuk konseling, dan melihat status, tanggal, dan jam pemanggilan itu",
    );
    expect(may(["assessor"], "call_counselling_from_assessment")).toBe(true);
    expect(mayOpenTab(["assessor"], "assessment", "character_test")).toBe(true);
    expect(ROLES.assessor.rows).toBe("all");
  });

  it("refuses every other role to call a student for counselling from Asesmen karakter, Kepala Unit, Pengasuh, Konselor and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "assessor");
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "director",
        "head_of_program",
        "mentor",
        "counsellor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "call_counselling_from_assessment")).toBe(false);
    }
  });

  it("limits calling from Asesmen karakter to the rows of Penilai Mahasiswa, not those of another role of the account", () => {
    const account = {
      id: "a1",
      roles: ["head_of_unit", "mentor"] as RoleId[],
      studyProgramId: null,
      studentId: null,
    };
    expect(
      rowLimitForAction(account, "call_counselling_from_assessment"),
    ).toEqual({
      kind: "some",
      studyProgramIds: [],
      menteesOf: [],
      studentIds: [],
    });
    expect(
      rowLimitForAction(
        { ...account, roles: ["mentor", "assessor"] },
        "call_counselling_from_assessment",
      ),
    ).toEqual({ kind: "all" });
  });

  it("lets Kepala Unit set the character grade scheme, on Penilaian karakter", () => {
    expect(ACTION_TITLES.set_grade_weights).toBe("Bobot penilaian");
    expect(may(["head_of_unit"], "set_grade_weights")).toBe(true);
    expect(mayOpenTab(["head_of_unit"], "assessment", "character")).toBe(true);
  });

  it("refuses every other role to set the character grade scheme, Penilai Mahasiswa, Pengasuh, Direktur, Ketua Program Studi and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toEqual(
      expect.arrayContaining([
        "assessor",
        "mentor",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "set_grade_weights")).toBe(false);
    }
  });

  it("opens Penilaian karakter to Direktur, Ketua Program Studi, Pengasuh and Penilai Mahasiswa to read, and to no other role", () => {
    const readers: RoleId[] = [
      "director",
      "head_of_program",
      "mentor",
      "assessor",
    ];
    for (const role of readers) {
      expect(mayOpenTab([role], "assessment", "character")).toBe(true);
    }
    const others = ROLE_IDS.filter(
      (role) => role !== "head_of_unit" && !readers.includes(role),
    );
    expect(others).toContain("student");
    for (const role of others) {
      expect(mayOpenTab([role], "assessment", "character")).toBe(false);
    }
  });

  const fixedGradeReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
    "assessor",
  ];

  it.each(fixedGradeReaders)(
    "lets %s read the grades of a closed semester",
    (role) => {
      expect(may([role], "view_fixed_grades")).toBe(true);
    },
  );

  it("refuses the grades of a closed semester to every other role, Mahasiswa, Konselor, Pegawai UPK and the BAM roles among them", () => {
    const others = ROLE_IDS.filter((role) => !fixedGradeReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "student",
        "counsellor",
        "upk_staff",
        ...BAM_ROLES,
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_fixed_grades")).toBe(false);
    }
  });

  it("gives the right to read the grades of a closed semester to exactly the roles that read Daftar nilai karakter", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_fixed_grades")).toBe(
        mayOpenTab([role], "assessment", "character"),
      );
    }
  });

  it("limits the grades of a closed semester to the rows each role sees: its own program, its mentees today, or every student", () => {
    const account: AccountForAccess = {
      id: "mentor-account",
      roles: ["head_of_program"],
      studyProgramId: 7,
      studentId: null,
    };
    expect(rowLimitForAction(account, "view_fixed_grades")).toEqual({
      kind: "some",
      studyProgramIds: [7],
      menteesOf: [],
      studentIds: [],
    });
    expect(
      rowLimitForAction(
        { ...account, roles: ["mentor"], studyProgramId: null },
        "view_fixed_grades",
      ),
    ).toEqual({
      kind: "some",
      studyProgramIds: [],
      menteesOf: ["mentor-account"],
      studentIds: [],
    });
    expect(
      rowLimitForAction(
        { ...account, roles: ["assessor"] },
        "view_fixed_grades",
      ),
    ).toEqual({ kind: "all" });
    // A role without the right adds no rows, however many it sees elsewhere.
    expect(
      rowLimitForAction(
        { ...account, roles: ["mentor", "dorm_manager"] },
        "view_fixed_grades",
      ),
    ).toEqual({
      kind: "some",
      studyProgramIds: [],
      menteesOf: ["mentor-account"],
      studentIds: [],
    });
  });

  it("lets Kepala Unit and Penilai Mahasiswa enter fitness scores, on Penilaian jasmani", () => {
    expect(ACTION_TITLES.enter_fitness_scores).toBe("Penilaian jasmani");
    for (const role of ["head_of_unit", "assessor"] as const) {
      expect(may([role], "enter_fitness_scores")).toBe(true);
      expect(mayOpenTab([role], "assessment", "fitness")).toBe(true);
    }
  });

  it("refuses every other role to enter fitness scores, Direktur, Ketua Program Studi, Pengasuh, Konselor and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter(
      (role) => role !== "head_of_unit" && role !== "assessor",
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "director",
        "head_of_program",
        "mentor",
        "counsellor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "enter_fitness_scores")).toBe(false);
    }
  });

  it("opens Penilaian jasmani to Direktur, Ketua Program Studi and Pengasuh to read, and to no other role, Konselor and Mahasiswa among them", () => {
    const enterers: RoleId[] = ["head_of_unit", "assessor"];
    const readers: RoleId[] = ["director", "head_of_program", "mentor"];
    for (const role of readers) {
      expect(mayOpenTab([role], "assessment", "fitness")).toBe(true);
    }
    const others = ROLE_IDS.filter(
      (role) => !enterers.includes(role) && !readers.includes(role),
    );
    expect(others).toEqual(expect.arrayContaining(["counsellor", "student"]));
    for (const role of others) {
      expect(mayOpenTab([role], "assessment", "fitness")).toBe(false);
    }
  });

  it("lets Kepala Unit, Penilai Mahasiswa and Pengasuh read health notes, on Penilaian jasmani", () => {
    expect(ACTION_TITLES.view_health_notes).toBe("Melihat catatan kesehatan");
    for (const role of ["head_of_unit", "assessor", "mentor"] as const) {
      expect(may([role], "view_health_notes")).toBe(true);
      expect(mayOpenTab([role], "assessment", "fitness")).toBe(true);
    }
  });

  it("refuses every other role to read health notes, Direktur, Ketua Program Studi, Konselor, the BAM roles and Mahasiswa among them", () => {
    const readers: RoleId[] = ["head_of_unit", "assessor", "mentor"];
    const others = ROLE_IDS.filter((role) => !readers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "director",
        "head_of_program",
        "counsellor",
        "bam_health",
        "bam_bphk",
        "dorm_manager",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_health_notes")).toBe(false);
    }
  });

  it("lets Kepala Unit alone read the recap of every student's health", () => {
    expect(ACTION_TITLES.view_health_recap).toBe(
      "Rekap data kesehatan seluruh mahasiswa",
    );
    expect(may(["head_of_unit"], "view_health_recap")).toBe(true);
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toEqual(
      expect.arrayContaining([
        "assessor",
        "mentor",
        "director",
        "head_of_program",
        "bam_health",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_health_recap")).toBe(false);
    }
  });

  const dormHealthWriters: RoleId[] = ["head_of_unit", "bam_health"];
  const dormHealthReaders: RoleId[] = [
    ...dormHealthWriters,
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
    "mentor",
  ];
  const dormHealthCounters: RoleId[] = ["director", "head_of_program"];

  it("lets Kepala Unit and BAM - Kesehatan alone write health notes of dorm residents, on Asrama > Kesehatan", () => {
    expect(ACTION_TITLES.write_dorm_health_notes).toBe(
      "Menulis catatan kesehatan penghuni asrama",
    );
    for (const role of dormHealthWriters) {
      expect(may([role], "write_dorm_health_notes")).toBe(true);
      expect(mayOpenTab([role], "dorm", "health")).toBe(true);
    }
    const others = ROLE_IDS.filter((role) => !dormHealthWriters.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "dorm_manager",
        "bam_bphk",
        "mentor",
        "director",
        "head_of_program",
        "assessor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "write_dorm_health_notes")).toBe(false);
    }
  });

  it("lets the writers, Pengelola Asrama, BAM - BPHK and Pengasuh read the list of sick residents, on Asrama > Kesehatan", () => {
    expect(ACTION_TITLES.view_dorm_health_notes).toContain(
      "Melihat daftar mahasiswa asrama yang sakit",
    );
    for (const role of dormHealthReaders) {
      expect(may([role], "view_dorm_health_notes")).toBe(true);
      expect(mayOpenTab([role], "dorm", "health")).toBe(true);
    }
  });

  it("refuses the list of sick residents to every other role, Direktur and Ketua Program Studi among them", () => {
    const others = ROLE_IDS.filter((role) => !dormHealthReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "director",
        "head_of_program",
        "bam_compliance",
        "counsellor",
        "assessor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_health_notes")).toBe(false);
    }
  });

  it("gives Direktur and Ketua Program Studi alone the numbers of the residents' health, without names", () => {
    expect(ACTION_TITLES.view_dorm_health_numbers).toContain("tanpa nama");
    for (const role of dormHealthCounters) {
      expect(may([role], "view_dorm_health_numbers")).toBe(true);
      expect(mayOpenTab([role], "dorm", "health")).toBe(true);
    }
    const others = ROLE_IDS.filter(
      (role) => !dormHealthCounters.includes(role),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_health_numbers")).toBe(false);
    }
  });

  it("opens Asrama > Kesehatan only to the roles that write, read or count the residents' health", () => {
    const opening = [...dormHealthReaders, ...dormHealthCounters];
    const others = ROLE_IDS.filter((role) => !opening.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "student",
        "bam_compliance",
        "bam_household",
        "bam_spiritual",
        "bam_catering",
        "bam_arts_sports",
        "counsellor",
        "assessor",
        "upk_staff",
        "discipline_officer",
      ]),
    );
    for (const role of others) {
      expect(mayOpenTab([role], "dorm", "health")).toBe(false);
    }
  });

  const dormStatusChangers: RoleId[] = [...dormHealthWriters, "dorm_manager"];

  it("lets Pengelola Asrama, Kepala Unit and BAM - Kesehatan change a sick resident's status, on Asrama > Kesehatan, where they read the list", () => {
    expect(ACTION_TITLES.change_dorm_health_status).toBe(
      "Mengubah status perawatan penghuni asrama yang sakit",
    );
    for (const role of dormStatusChangers) {
      expect(may([role], "change_dorm_health_status")).toBe(true);
      expect(may([role], "view_dorm_health_notes")).toBe(true);
      expect(mayOpenTab([role], "dorm", "health")).toBe(true);
    }
  });

  it("refuses to change a sick resident's status to every other role, BAM - BPHK, Pengasuh, Direktur and Ketua Program Studi among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !dormStatusChangers.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "mentor",
        "director",
        "head_of_program",
        "counsellor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "change_dorm_health_status")).toBe(false);
    }
  });

  it("lets Pengelola Asrama, Kepala Unit and BAM - Kesehatan remove a resident's health notes, on Asrama > Kesehatan, where they read the list", () => {
    expect(ACTION_TITLES.remove_dorm_health_notes).toBe(
      "Menghapus catatan kesehatan dan status penghuni asrama",
    );
    for (const role of dormStatusChangers) {
      expect(may([role], "remove_dorm_health_notes")).toBe(true);
      expect(may([role], "view_dorm_health_notes")).toBe(true);
      expect(mayOpenTab([role], "dorm", "health")).toBe(true);
    }
  });

  it("refuses to remove a resident's health notes to every other role, BAM - BPHK, Pengasuh, Direktur and Ketua Program Studi among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !dormStatusChangers.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "mentor",
        "director",
        "head_of_program",
        "counsellor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "remove_dorm_health_notes")).toBe(false);
    }
  });

  it("lets Kepala Unit and Pengelola Asrama alone keep the list of care rooms, on Asrama > Kesehatan, where they read the list", () => {
    expect(ACTION_TITLES.manage_dorm_care_rooms).toBe(
      "Mengatur daftar ruang perawatan asrama",
    );
    const keepers = ROLE_IDS.filter((role) =>
      may([role], "manage_dorm_care_rooms"),
    );
    expect(keepers).toEqual(["head_of_unit", "dorm_manager"]);
    for (const role of keepers) {
      expect(may([role], "view_dorm_health_notes")).toBe(true);
      expect(mayOpenTab([role], "dorm", "health")).toBe(true);
    }
  });

  const markReaders: RoleId[] = [
    ...dormHealthWriters,
    "dorm_manager",
    "mentor",
  ];

  it("lets Kepala Unit and BAM - Kesehatan alone set a mental health mark, on Asrama > Kesehatan", () => {
    expect(ACTION_TITLES.write_mental_health_marks).toBe(
      "Mengisi penanda potensi kesehatan mental penghuni asrama",
    );
    for (const role of dormHealthWriters) {
      expect(may([role], "write_mental_health_marks")).toBe(true);
      expect(mayOpenTab([role], "dorm", "health")).toBe(true);
    }
    const others = ROLE_IDS.filter((role) => !dormHealthWriters.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "dorm_manager",
        "mentor",
        "bam_bphk",
        "director",
        "head_of_program",
        "counsellor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "write_mental_health_marks")).toBe(false);
    }
  });

  it("lets the writers, Pengelola Asrama and Pengasuh read mental health marks, on Asrama > Kesehatan", () => {
    expect(ACTION_TITLES.view_mental_health_marks).toBe(
      "Melihat penanda potensi kesehatan mental penghuni asrama",
    );
    for (const role of markReaders) {
      expect(may([role], "view_mental_health_marks")).toBe(true);
      expect(mayOpenTab([role], "dorm", "health")).toBe(true);
    }
  });

  it("refuses mental health marks to every other role, BAM - BPHK, Direktur, Ketua Program Studi and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !markReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "director",
        "head_of_program",
        "student",
        "bam_compliance",
        "bam_household",
        "bam_spiritual",
        "bam_catering",
        "bam_arts_sports",
        "counsellor",
        "assessor",
        "upk_staff",
        "discipline_officer",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_mental_health_marks")).toBe(false);
    }
  });

  it("lets Kepala Unit alone read the log of mental health marks", () => {
    expect(ACTION_TITLES.view_mental_health_mark_log).toBe(
      "Melihat riwayat perubahan penanda potensi kesehatan mental",
    );
    expect(may(["head_of_unit"], "view_mental_health_mark_log")).toBe(true);
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toEqual(
      expect.arrayContaining(["bam_health", "dorm_manager", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "view_mental_health_mark_log")).toBe(false);
    }
  });

  it("lets Konselor alone read the dorm referrals, on Konseling", () => {
    expect(ACTION_TITLES.view_dorm_referrals).toContain(
      "Rujukan potensi kesehatan mental dari asrama",
    );
    expect(may(["counsellor"], "view_dorm_referrals")).toBe(true);
    expect(mayOpenPage(["counsellor"], "counselling")).toBe(true);
    expect(
      rowLimitForAction(
        {
          id: "x",
          roles: ["counsellor"],
          studyProgramId: null,
          studentId: null,
        },
        "view_dorm_referrals",
      ),
    ).toEqual({ kind: "all" });
  });

  it("refuses the dorm referrals to every other role, the writers and readers of the mark and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "counsellor");
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_health",
        "dorm_manager",
        "mentor",
        "head_of_unit",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_referrals")).toBe(false);
    }
  });

  it("gives Konselor no right to the marks themselves, their numbers or their log", () => {
    for (const action of [
      "write_mental_health_marks",
      "view_mental_health_marks",
      "view_mental_health_mark_log",
      "view_dorm_health_notes",
      "view_dorm_health_numbers",
    ] as const) {
      expect(may(["counsellor"], action)).toBe(false);
    }
    expect(mayOpenPage(["counsellor"], "dorm")).toBe(false);
  });

  it("opens Asesmen karakter to Direktur, Ketua Program Studi and Pengasuh to read, and not to Mahasiswa", () => {
    for (const role of ["director", "head_of_program", "mentor"] as const) {
      expect(mayOpenTab([role], "assessment", "character_test")).toBe(true);
    }
    expect(mayOpenTab(["student"], "assessment", "character_test")).toBe(false);
  });

  it("lets Konselor ask for, record and read a counselling consent, on Konseling", () => {
    expect(ACTION_TITLES.manage_counselling_consent).toContain(
      "Persetujuan konseling",
    );
    expect(may(["counsellor"], "manage_counselling_consent")).toBe(true);
    expect(mayOpenPage(["counsellor"], "counselling")).toBe(true);
  });

  it("refuses every other role to ask for, record or read a counselling consent, Kepala Unit, Pengasuh and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "counsellor");
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "director",
        "head_of_program",
        "mentor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "manage_counselling_consent")).toBe(false);
    }
  });

  it("lets Mahasiswa answer and withdraw their own counselling consent, on Konseling", () => {
    expect(may(["student"], "answer_own_counselling_consent")).toBe(true);
    expect(mayOpenPage(["student"], "counselling")).toBe(true);
  });

  it("refuses every other role to answer a counselling consent, Konselor among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toContain("counsellor");
    for (const role of others) {
      expect(may([role], "answer_own_counselling_consent")).toBe(false);
    }
  });

  it("lets Mahasiswa register for voluntary counselling and answer a proposed time, on Konseling", () => {
    expect(ACTION_TITLES.register_own_counselling).toContain(
      "konseling sukarela",
    );
    expect(may(["student"], "register_own_counselling")).toBe(true);
    expect(mayOpenPage(["student"], "counselling")).toBe(true);
  });

  it("refuses every other role to register for counselling, Konselor and Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["counsellor", "head_of_unit"]),
    );
    for (const role of others) {
      expect(may([role], "register_own_counselling")).toBe(false);
    }
  });

  it("lets Konselor see and schedule every counselling request, on Konseling", () => {
    expect(ACTION_TITLES.manage_counselling_schedules).toContain(
      "Jadwal konseling",
    );
    expect(may(["counsellor"], "manage_counselling_schedules")).toBe(true);
    expect(
      rowLimitForAction(
        {
          id: "x",
          roles: ["counsellor"],
          studyProgramId: null,
          studentId: null,
        },
        "manage_counselling_schedules",
      ),
    ).toEqual({ kind: "all" });
  });

  it("refuses every other role to see or schedule counselling requests, Kepala Unit, Pengasuh, Pembina Disiplin Mahasiswa and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "counsellor");
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "mentor",
        "discipline_officer",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "manage_counselling_schedules")).toBe(false);
    }
  });

  it("lets Konselor record and read mental health screenings, on Penilaian > Kesehatan mental", () => {
    expect(ACTION_TITLES.record_mental_health_screenings).toContain(
      "Kesehatan mental",
    );
    expect(may(["counsellor"], "record_mental_health_screenings")).toBe(true);
    expect(mayOpenTab(["counsellor"], "assessment", "mental_health")).toBe(
      true,
    );
  });

  it("refuses every other role to record or read a mental health screening, Kepala Unit, Direktur, Pengasuh and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "counsellor");
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "director",
        "head_of_program",
        "mentor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "record_mental_health_screenings")).toBe(false);
    }
  });

  const screeningCounters: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
  ];

  it("lets Kepala Unit, Direktur, Ketua Program Studi and Pengasuh see the campus count of screened students, without names", () => {
    expect(ACTION_TITLES.view_mental_health_screening_count).toContain(
      "tanpa nama",
    );
    for (const role of screeningCounters) {
      expect(may([role], "view_mental_health_screening_count")).toBe(true);
      expect(mayOpenTab([role], "assessment", "mental_health")).toBe(true);
    }
  });

  it("refuses the campus count of screened students to every other role, Penilai Mahasiswa, Pegawai UPK and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !screeningCounters.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "assessor",
        "upk_staff",
        "discipline_officer",
        "dorm_manager",
        "bam_health",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_mental_health_screening_count")).toBe(false);
    }
  });

  it("lets Kepala Unit, Direktur, Ketua Program Studi and Pengasuh read the counselling data published for their role, on Kesehatan mental", () => {
    expect(ACTION_TITLES.view_shared_counselling_data).toContain(
      "dipublikasikan konselor",
    );
    expect(ACTION_TITLES.view_shared_counselling_data).toContain(
      "Sesi konseling 30 hari",
    );
    for (const role of screeningCounters) {
      expect(may([role], "view_shared_counselling_data")).toBe(true);
      expect(mayOpenTab([role], "assessment", "mental_health")).toBe(true);
    }
  });

  it("refuses the shared counselling data to every other role, Konselor, Penilai Mahasiswa, Pegawai UPK, Pengelola Asrama, the BAM roles and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !screeningCounters.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "counsellor",
        "assessor",
        "upk_staff",
        "dorm_manager",
        ...BAM_ROLES,
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_shared_counselling_data")).toBe(false);
    }
  });

  it("gives the shared counselling data to the same roles as the campus count of screened students", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_shared_counselling_data")).toBe(
        may([role], "view_mental_health_screening_count"),
      );
    }
  });

  it("keeps Ketua Program Studi to their program and Pengasuh to their mentees for the shared counselling data", () => {
    const account = {
      id: "m",
      roles: ["head_of_program", "mentor"] as RoleId[],
      studyProgramId: 7,
      studentId: null,
    };
    expect(rowLimitForAction(account, "view_shared_counselling_data")).toEqual({
      kind: "some",
      studyProgramIds: [7],
      menteesOf: ["m"],
      studentIds: [],
    });
  });

  it("opens Kesehatan mental to Konselor, Kepala Unit, Direktur, Ketua Program Studi and Pengasuh only", () => {
    const openers: RoleId[] = [
      "counsellor",
      "head_of_unit",
      "director",
      "head_of_program",
      "mentor",
    ];
    for (const role of ROLE_IDS) {
      expect(mayOpenTab([role], "assessment", "mental_health")).toBe(
        openers.includes(role),
      );
    }
  });

  it("lets Konselor write, change and read every counselling session, on Konseling", () => {
    expect(ACTION_TITLES.keep_counselling_sessions).toContain("Sesi konseling");
    expect(may(["counsellor"], "keep_counselling_sessions")).toBe(true);
    expect(
      rowLimitForAction(
        {
          id: "x",
          roles: ["counsellor"],
          studyProgramId: null,
          studentId: null,
        },
        "keep_counselling_sessions",
      ),
    ).toEqual({ kind: "all" });
  });

  it("refuses every other role to write or read a counselling session, Mahasiswa, Kepala Unit, Direktur, Ketua Program Studi and Pengasuh among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "counsellor");
    expect(others).toEqual(
      expect.arrayContaining([
        "student",
        "head_of_unit",
        "director",
        "head_of_program",
        "mentor",
      ]),
    );
    for (const role of others) {
      expect(may([role], "keep_counselling_sessions")).toBe(false);
    }
  });

  it("lets Mahasiswa see how many counselling sessions they had and the next one, on Konseling", () => {
    expect(ACTION_TITLES.view_own_counselling_sessions).toContain(
      "tanpa catatan sesi",
    );
    expect(may(["student"], "view_own_counselling_sessions")).toBe(true);
  });

  it("refuses every other role to see a student's own count of sessions, Konselor and Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["counsellor", "head_of_unit", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "view_own_counselling_sessions")).toBe(false);
    }
  });

  it("lets Konselor ask to share, publish and withdraw counselling data of every student, on Konseling", () => {
    expect(ACTION_TITLES.share_counselling_data).toContain(
      "Publikasi data kesehatan mental",
    );
    expect(may(["counsellor"], "share_counselling_data")).toBe(true);
    expect(mayOpenPage(["counsellor"], "counselling")).toBe(true);
    expect(
      rowLimitForAction(
        {
          id: "x",
          roles: ["counsellor"],
          studyProgramId: null,
          studentId: null,
        },
        "share_counselling_data",
      ),
    ).toEqual({ kind: "all" });
  });

  it("refuses every other role to ask to share or publish counselling data, the recipients and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "counsellor");
    expect(others).toEqual(
      expect.arrayContaining([
        "student",
        "head_of_unit",
        "director",
        "head_of_program",
        "mentor",
      ]),
    );
    for (const role of others) {
      expect(may([role], "share_counselling_data")).toBe(false);
    }
  });

  it("lets Konselor read Daftar mahasiswa of counselling with the session notes of every student, on Konseling", () => {
    expect(ACTION_TITLES.view_counselling_students).toContain(
      "Daftar mahasiswa konseling",
    );
    expect(may(["counsellor"], "view_counselling_students")).toBe(true);
    expect(mayOpenPage(["counsellor"], "counselling")).toBe(true);
    expect(
      rowLimitForAction(
        {
          id: "x",
          roles: ["counsellor"],
          studyProgramId: null,
          studentId: null,
        },
        "view_counselling_students",
      ),
    ).toEqual({ kind: "all" });
  });

  it("lets Konselor alone close and reopen the counselling of a student", () => {
    expect(ROLE_IDS.filter((role) => may([role], "close_counselling"))).toEqual(
      ["counsellor"],
    );
  });

  it("refuses every other role Daftar mahasiswa of counselling, its numbers and its Rincian", () => {
    const others = ROLE_IDS.filter((role) => role !== "counsellor");
    expect(others).toEqual(
      expect.arrayContaining([
        "student",
        "head_of_unit",
        "director",
        "head_of_program",
        "mentor",
        "discipline_officer",
        "assessor",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_counselling_students")).toBe(false);
    }
  });

  const dashboardRoles: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
  ];

  it("lets Kepala Unit, Direktur and Ketua Program Studi read Dashboard pembangunan karakter, Ketua Program Studi for their own program only", () => {
    expect(ACTION_TITLES.view_character_dashboard).toContain(
      "dashboard pembangunan karakter",
    );
    for (const role of dashboardRoles) {
      expect(may([role], "view_character_dashboard")).toBe(true);
      expect(mayOpenPage([role], "dashboard")).toBe(true);
    }
    expect(
      rowLimitForAction(
        {
          id: "x",
          roles: ["head_of_program", "mentor"],
          studyProgramId: 7,
          studentId: null,
        },
        "view_character_dashboard",
      ),
    ).toEqual({
      kind: "some",
      studyProgramIds: [7],
      menteesOf: [],
      studentIds: [],
    });
  });

  it("refuses every other role the numbers of Dashboard pembangunan karakter, Pengasuh, Konselor, Mahasiswa, Pegawai UPK and the BAM roles among them", () => {
    const others = ROLE_IDS.filter((role) => !dashboardRoles.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "mentor",
        "counsellor",
        "student",
        "upk_staff",
        ...BAM_ROLES,
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_character_dashboard")).toBe(false);
    }
    const withoutPage: RoleId[] = [
      "counsellor",
      "student",
      "upk_staff",
      ...BAM_ROLES,
    ];
    for (const role of withoutPage) {
      expect(mayOpenPage([role], "dashboard")).toBe(false);
    }
  });

  it("lets Pengasuh read Dashboard anak asuh, for their own anak asuh only", () => {
    expect(ACTION_TITLES.view_mentee_dashboard).toContain(
      "dashboard anak asuh",
    );
    expect(may(["mentor"], "view_mentee_dashboard")).toBe(true);
    expect(mayOpenPage(["mentor"], "dashboard")).toBe(true);
    expect(
      rowLimitForAction(
        {
          id: "x",
          roles: ["head_of_unit", "mentor"],
          studyProgramId: 7,
          studentId: null,
        },
        "view_mentee_dashboard",
      ),
    ).toEqual({
      kind: "some",
      studyProgramIds: [],
      menteesOf: ["x"],
      studentIds: [],
    });
  });

  it("refuses every other role Dashboard anak asuh, the three roles of Dashboard pembangunan karakter among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "mentor");
    expect(others).toEqual(
      expect.arrayContaining([...dashboardRoles, "student", "counsellor"]),
    );
    for (const role of others) {
      expect(may([role], "view_mentee_dashboard")).toBe(false);
    }
  });

  it("lets Mahasiswa approve, decline and withdraw the sharing of their own counselling data, on Konseling", () => {
    expect(ACTION_TITLES.answer_own_counselling_sharing).toContain(
      "berbagi data",
    );
    expect(may(["student"], "answer_own_counselling_sharing")).toBe(true);
    expect(mayOpenPage(["student"], "counselling")).toBe(true);
  });

  it("refuses every other role to answer a sharing of counselling data, Konselor, Kepala Unit and Pengasuh among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["counsellor", "head_of_unit", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "answer_own_counselling_sharing")).toBe(false);
    }
  });

  it("lets Mahasiswa fill in the evaluation of their own counselling sessions, on Profil saya", () => {
    expect(may(["student"], "evaluate_own_counselling")).toBe(true);
    expect(mayOpenPage(["student"], "profile")).toBe(true);
  });

  it("refuses every other role to fill in a counselling evaluation, Konselor and Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["counsellor", "head_of_unit"]),
    );
    for (const role of others) {
      expect(may([role], "evaluate_own_counselling")).toBe(false);
    }
  });

  it("names the right to fill in a counselling evaluation in words for the list of rights", () => {
    expect(ACTION_TITLES.evaluate_own_counselling).toBe(
      "Mengisi evaluasi penyelenggaraan konseling atas sesi konseling sendiri",
    );
  });

  it("lets Kepala Unit and Konselor read Rekap Evaluasi Konseling, on Konseling", () => {
    for (const role of ["head_of_unit", "counsellor"] as const) {
      expect(may([role], "view_counselling_evaluations")).toBe(true);
      expect(mayOpenPage([role], "counselling")).toBe(true);
    }
  });

  it("refuses Rekap Evaluasi Konseling to every other role, Mahasiswa, Direktur and Pengasuh among them", () => {
    const readers: RoleId[] = ["head_of_unit", "counsellor"];
    const others = ROLE_IDS.filter((role) => !readers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["student", "director", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "view_counselling_evaluations")).toBe(false);
    }
  });

  it("names the right to read Rekap Evaluasi Konseling in words for the list of rights", () => {
    expect(ACTION_TITLES.view_counselling_evaluations).toBe(
      "Rekap Evaluasi Konseling: melihat hasil evaluasi penyelenggaraan konseling per semester, tanpa nama",
    );
  });

  it("lets Konselor alone see Kalender konseling, and names it in words", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_counselling_calendar")).toBe(
        role === "counsellor",
      );
    }
    expect(ACTION_TITLES.view_counselling_calendar).toBe(
      "Kalender konseling: melihat jadwal sebulan dalam bentuk kalender",
    );
  });

  it("lets Kepala Unit alone read the recap of each Konselor, and names it in words", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_evaluations_of_each_counsellor")).toBe(
        role === "head_of_unit",
      );
    }
    expect(ACTION_TITLES.view_evaluations_of_each_counsellor).toBe(
      "Rekap Evaluasi Konseling: melihat rekap setiap konselor, bukan hanya rekap sendiri",
    );
  });

  it("lets Kepala Unit alone set Konselor yang bertugas, and Kepala Unit and Konselor read it", () => {
    const readers: RoleId[] = ["head_of_unit", "counsellor"];
    for (const role of ROLE_IDS) {
      expect(may([role], "set_counsellor_duty")).toBe(role === "head_of_unit");
      expect(may([role], "view_counsellor_duty")).toBe(readers.includes(role));
    }
  });

  it("names the rights to set and read Konselor yang bertugas in words for the list of rights", () => {
    expect(ACTION_TITLES.set_counsellor_duty).toBe(
      "Konselor yang bertugas: mengatur hari bertugas setiap konselor",
    );
    expect(ACTION_TITLES.view_counsellor_duty).toBe(
      "Konselor yang bertugas: melihat hari bertugas setiap konselor",
    );
  });

  it("opens Konseling to Konselor, Mahasiswa and Kepala Unit only, not to Direktur, Ketua Program Studi or Pengasuh", () => {
    const openers: RoleId[] = ["counsellor", "student", "head_of_unit"];
    for (const role of ROLE_IDS) {
      expect(mayOpenPage([role], "counselling")).toBe(openers.includes(role));
    }
  });

  it("opens every tab of Konseling to Konselor, only Evaluasi and Pengaturan to Kepala Unit, and none to Mahasiswa or any other role", () => {
    expect(tabsFor(["counsellor"], "counselling")[0]?.id).toBe("tasks");
    expect(tabsFor(["head_of_unit"], "counselling")[0]?.id).toBe("evaluation");
    const tabs = [
      "tasks",
      "calendar",
      "students",
      "published",
      "evaluation",
      "settings",
    ];
    for (const tab of tabs) {
      expect(mayOpenTab(["counsellor"], "counselling", tab)).toBe(true);
      expect(mayOpenTab(["head_of_unit"], "counselling", tab)).toBe(
        tab === "evaluation" || tab === "settings",
      );
    }
    const others = ROLE_IDS.filter(
      (role) => role !== "counsellor" && role !== "head_of_unit",
    );
    for (const role of others) {
      expect(tabsFor([role], "counselling")).toEqual([]);
    }
  });

  const disciplineReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
    "discipline_officer",
  ];

  it.each(disciplineReaders)("lets %s read discipline records", (role) => {
    expect(may([role], "view_discipline_records")).toBe(true);
  });

  it("refuses every other role to read discipline records, Penilai Mahasiswa and Mahasiswa among them", () => {
    expect(ACTION_TITLES.view_discipline_records).toBe(
      "Melihat catatan disiplin mahasiswa, juga riwayat pelanggaran disiplin di detail mahasiswa",
    );
    const others = ROLE_IDS.filter((role) => !disciplineReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["assessor", "student", "counsellor"]),
    );
    for (const role of others) {
      expect(may([role], "view_discipline_records")).toBe(false);
    }
  });

  it("limits Ketua Program Studi to their program and Pengasuh to their own mentees when reading discipline records", () => {
    expect(ROLES.head_of_program.rows).toBe("own_program");
    expect(ROLES.mentor.rows).toBe("own_mentees");
  });

  it("lets the staff who open the student detail read its discipline history there, and Pembina Disiplin Mahasiswa only through the small detail", () => {
    const detailReaders: RoleId[] = [
      "head_of_unit",
      "director",
      "head_of_program",
      "mentor",
    ];
    for (const role of detailReaders) {
      expect(may([role], "view_discipline_records")).toBe(true);
      expect(may([role], "view_student_detail")).toBe(true);
    }
    expect(may(["discipline_officer"], "view_discipline_records")).toBe(true);
    expect(may(["discipline_officer"], "view_student_detail")).toBe(false);
  });

  it.each([
    "counsellor",
    "assessor",
    "upk_staff",
    "dorm_manager",
    "student",
    ...BAM_ROLES,
  ] as const)("refuses %s the discipline history of a student", (role) => {
    expect(may([role], "view_discipline_records")).toBe(false);
  });

  it("keeps Ketua Program Studi to their program and Pengasuh to their mentees for the discipline history, whatever wide role without it they also hold", () => {
    const head: AccountForAccess = {
      id: "account-1",
      roles: ["head_of_program", "counsellor"],
      studyProgramId: 7,
      studentId: null,
    };
    const mentor: AccountForAccess = {
      ...head,
      roles: ["mentor", "assessor"],
      studyProgramId: null,
    };

    expect(rowLimitForAction(head, "view_discipline_records")).toEqual({
      kind: "some",
      studyProgramIds: [7],
      menteesOf: [],
      studentIds: [],
    });
    expect(rowLimitForAction(mentor, "view_discipline_records")).toEqual({
      kind: "some",
      studyProgramIds: [],
      menteesOf: ["account-1"],
      studentIds: [],
    });
  });

  const penaltyRecorders: RoleId[] = ["discipline_officer", "head_of_unit"];

  it("lets Pembina Disiplin Mahasiswa and Kepala Unit alone record discipline penalties and correct them with Ubah, on Pembinaan > Pelanggaran disiplin", () => {
    expect(ACTION_TITLES.record_discipline_penalties).toBe(
      "Mencatat pelanggaran dan hukuman disiplin, dan mengubah tanggal, uraian, nomor keputusan, dan kerja sosialnya",
    );
    for (const role of penaltyRecorders) {
      expect(may([role], "record_discipline_penalties")).toBe(true);
      expect(may([role], "view_discipline_records")).toBe(true);
      expect(mayOpenTab([role], "guidance", "discipline")).toBe(true);
    }
    const others = ROLE_IDS.filter((role) => !penaltyRecorders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["director", "head_of_program", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "record_discipline_penalties")).toBe(false);
    }
  });

  it("lets the same two roles alone follow up a discipline penalty, its status, conditions and Keputusan, every other reader only reading it", () => {
    expect(ACTION_TITLES.follow_up_discipline_penalties).toBe(
      "Menindaklanjuti hukuman disiplin: status, syarat melanjutkan studi, dan keputusan",
    );
    for (const role of penaltyRecorders) {
      expect(may([role], "follow_up_discipline_penalties")).toBe(true);
      expect(ROLES[role].rows).toBe("all");
    }
    const others = ROLE_IDS.filter((role) => !penaltyRecorders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["director", "head_of_program", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "follow_up_discipline_penalties")).toBe(false);
    }
  });

  it("limits following up a penalty to the rows of the roles that may, not those of another role of the account", () => {
    const account = {
      id: "a1",
      roles: ["mentor", "head_of_program"] as RoleId[],
      studyProgramId: 7,
      studentId: null,
    };
    expect(
      rowLimitForAction(account, "follow_up_discipline_penalties"),
    ).toEqual({
      kind: "some",
      studyProgramIds: [],
      menteesOf: [],
      studentIds: [],
    });
    expect(
      rowLimitForAction(
        { ...account, roles: ["mentor", "discipline_officer"] },
        "follow_up_discipline_penalties",
      ),
    ).toEqual({ kind: "all" });
  });

  it("lets Pembina Disiplin Mahasiswa alone send a student to mandatory counselling from a penalty and read how those requests stand", () => {
    expect(ACTION_TITLES.assign_counselling_from_penalty).toBe(
      "Tugaskan konseling wajib: menugaskan mahasiswa ke konseling wajib dari hukuman disiplin, dan melihat status, tanggal, dan jam penugasan itu",
    );
    expect(may(["discipline_officer"], "assign_counselling_from_penalty")).toBe(
      true,
    );
    expect(mayOpenTab(["discipline_officer"], "guidance", "discipline")).toBe(
      true,
    );
    expect(ROLES.discipline_officer.rows).toBe("all");
  });

  it("refuses every other role to send a student to mandatory counselling from a penalty, Kepala Unit and the roles that read penalties among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "discipline_officer");
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "director",
        "head_of_program",
        "mentor",
        "counsellor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "assign_counselling_from_penalty")).toBe(false);
    }
  });

  it("limits sending to mandatory counselling from a penalty to the rows of Pembina Disiplin Mahasiswa, not those of another role of the account", () => {
    const account = {
      id: "a1",
      roles: ["head_of_unit", "mentor"] as RoleId[],
      studyProgramId: null,
      studentId: null,
    };
    expect(
      rowLimitForAction(account, "assign_counselling_from_penalty"),
    ).toEqual({
      kind: "some",
      studyProgramIds: [],
      menteesOf: [],
      studentIds: [],
    });
    expect(
      rowLimitForAction(
        { ...account, roles: ["mentor", "discipline_officer"] },
        "assign_counselling_from_penalty",
      ),
    ).toEqual({ kind: "all" });
  });

  it("opens Pelanggaran disiplin to exactly the roles that read discipline records, not to Mahasiswa, Konselor, Penilai Mahasiswa, Pegawai UPK, Pengelola Asrama or BAM", () => {
    const others = ROLE_IDS.filter((role) => !disciplineReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "student",
        "counsellor",
        "assessor",
        "upk_staff",
        "dorm_manager",
        ...BAM_ROLES,
      ]),
    );
    for (const role of disciplineReaders) {
      expect(mayOpenTab([role], "guidance", "discipline")).toBe(true);
    }
    for (const role of others) {
      expect(mayOpenTab([role], "guidance", "discipline")).toBe(false);
    }
  });

  const coachingReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
  ];

  it("opens Pembinaan karakter to Kepala Unit, Direktur, Ketua Program Studi and Pengasuh alone", () => {
    const others = ROLE_IDS.filter((role) => !coachingReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "discipline_officer",
        "student",
        "counsellor",
        "assessor",
        "dorm_manager",
        ...BAM_ROLES,
      ]),
    );
    for (const role of coachingReaders) {
      expect(mayOpenTab([role], "guidance", "character")).toBe(true);
    }
    for (const role of others) {
      expect(mayOpenTab([role], "guidance", "character")).toBe(false);
    }
  });

  it("lets Kepala Unit and Pengasuh alone change a coaching status", () => {
    expect(ACTION_TITLES.change_coaching_status).toBe(
      "Mengubah status pembinaan karakter dan catatannya",
    );
    expect(may(["head_of_unit"], "change_coaching_status")).toBe(true);
    expect(may(["mentor"], "change_coaching_status")).toBe(true);
    const others = ROLE_IDS.filter(
      (role) => role !== "head_of_unit" && role !== "mentor",
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "director",
        "head_of_program",
        "discipline_officer",
        "student",
        "counsellor",
        "assessor",
        "dorm_manager",
        ...BAM_ROLES,
      ]),
    );
    for (const role of others) {
      expect(may([role], "change_coaching_status")).toBe(false);
    }
  });

  it("limits changing a coaching status to every student for Kepala Unit and to their own mentees for Pengasuh, not to the program of a Ketua Program Studi who is also Pengasuh", () => {
    const account = {
      id: "a1",
      roles: ["head_of_program", "mentor"] as RoleId[],
      studyProgramId: 7,
      studentId: null,
    };
    expect(rowLimitForAction(account, "change_coaching_status")).toEqual({
      kind: "some",
      studyProgramIds: [],
      menteesOf: ["a1"],
      studentIds: [],
    });
    expect(rowLimitForTab(account, "guidance", "character")).toEqual({
      kind: "some",
      studyProgramIds: [7],
      menteesOf: ["a1"],
      studentIds: [],
    });
    expect(
      rowLimitForAction(
        { ...account, roles: ["head_of_unit", "mentor"] },
        "change_coaching_status",
      ),
    ).toEqual({ kind: "all" });
  });

  it("keeps Catatan pelanggaran closed to Pengasuh, who reads discipline penalties", () => {
    expect(mayOpenTab(["mentor"], "guidance", "violation_notes")).toBe(false);
  });

  const violationNoteWriters: RoleId[] = ["discipline_officer", "head_of_unit"];
  const violationNoteReaders: RoleId[] = [
    ...violationNoteWriters,
    "director",
    "head_of_program",
  ];

  it("lets Pembina Disiplin Mahasiswa and Kepala Unit alone write and remove violation notes, on Pembinaan > Catatan pelanggaran", () => {
    expect(ACTION_TITLES.write_violation_notes).toBe(
      "Mencatat dan menghapus catatan pelanggaran",
    );
    for (const role of violationNoteWriters) {
      expect(may([role], "write_violation_notes")).toBe(true);
      expect(mayOpenTab([role], "guidance", "violation_notes")).toBe(true);
    }
    const others = ROLE_IDS.filter(
      (role) => !violationNoteWriters.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining(["director", "head_of_program", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "write_violation_notes")).toBe(false);
    }
  });

  it("lets the writers, Direktur and Ketua Program Studi read violation notes, Ketua Program Studi their own program only", () => {
    expect(ACTION_TITLES.view_violation_notes).toBe(
      "Melihat catatan pelanggaran",
    );
    for (const role of violationNoteReaders) {
      expect(may([role], "view_violation_notes")).toBe(true);
    }
    expect(ROLES.head_of_program.rows).toBe("own_program");
    const others = ROLE_IDS.filter(
      (role) => !violationNoteReaders.includes(role),
    );
    for (const role of others) {
      expect(may([role], "view_violation_notes")).toBe(false);
    }
  });

  it("opens Catatan pelanggaran to exactly the roles that read violation notes, not to Pengasuh, Mahasiswa, Konselor, Pengelola Asrama or BAM", () => {
    const others = ROLE_IDS.filter(
      (role) => !violationNoteReaders.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "mentor",
        "student",
        "counsellor",
        "dorm_manager",
        ...BAM_ROLES,
      ]),
    );
    for (const role of violationNoteReaders) {
      expect(mayOpenTab([role], "guidance", "violation_notes")).toBe(true);
    }
    for (const role of others) {
      expect(mayOpenTab([role], "guidance", "violation_notes")).toBe(false);
    }
  });

  it("lets Mahasiswa ask for and cancel their own dorm leave, on a page that asks them to live in the dorm", () => {
    expect(may(["student"], "ask_dorm_leave")).toBe(true);
    expect(may(["student"], "view_dorm_leave")).toBe(false);
    expect(mayOpenTab(["student"], "dorm", "leave")).toBe(true);
    expect(needsDormResident(["student"], "dorm")).toBe(true);
  });

  it("refuses every other role to ask for dorm leave", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "ask_dorm_leave")).toBe(false);
    }
  });

  it("lets Mahasiswa report back to the dorm from their own leave, on a page that asks them to live in the dorm", () => {
    expect(may(["student"], "report_dorm_return")).toBe(true);
    expect(mayOpenTab(["student"], "dorm", "leave")).toBe(true);
    expect(needsDormResident(["student"], "dorm")).toBe(true);
  });

  it("refuses every other role to report back to the dorm", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["bam_bphk", "dorm_manager", "head_of_unit"]),
    );
    for (const role of others) {
      expect(may([role], "report_dorm_return")).toBe(false);
    }
  });

  it("lets BAM - BPHK verify and reject a report of a return, on Perizinan asrama", () => {
    expect(may(["bam_bphk"], "verify_dorm_return")).toBe(true);
    expect(mayOpenTab(["bam_bphk"], "dorm", "leave")).toBe(true);
  });

  it("refuses every other role to verify a report of a return, Pengelola Asrama and Kepala Unit among them", () => {
    const verifiers: RoleId[] = ["bam_bphk", "bam_kabid_sisfo"];
    const others = ROLE_IDS.filter((role) => !verifiers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["dorm_manager", "head_of_unit", "bam_health"]),
    );
    for (const role of others) {
      expect(may([role], "verify_dorm_return")).toBe(false);
    }
  });

  it("lets BAM - KI approve and reject a report of a return, on Perizinan asrama", () => {
    expect(may(["bam_compliance"], "check_dorm_return")).toBe(true);
    expect(mayOpenTab(["bam_compliance"], "dorm", "leave")).toBe(true);
  });

  it("refuses every other role to approve or reject a report of a return as BAM - KI, BAM - BPHK and Pengelola Asrama among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "bam_compliance");
    expect(others).toEqual(
      expect.arrayContaining(["bam_bphk", "dorm_manager", "head_of_unit"]),
    );
    for (const role of others) {
      expect(may([role], "check_dorm_return")).toBe(false);
    }
  });

  it("lets Pengelola Asrama validate and reject a report of a return", () => {
    expect(may(["dorm_manager"], "validate_dorm_return")).toBe(true);
  });

  it("refuses every other role to validate a report of a return, BAM - BPHK and Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "dorm_manager");
    expect(others).toEqual(
      expect.arrayContaining(["bam_bphk", "head_of_unit", "director"]),
    );
    for (const role of others) {
      expect(may([role], "validate_dorm_return")).toBe(false);
    }
  });

  const returnRecorders: RoleId[] = [
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
  ];

  it.each(returnRecorders)(
    "lets %s record that a resident is back, on Perizinan asrama",
    (role) => {
      expect(may([role], "record_dorm_return")).toBe(true);
      expect(mayOpenTab([role], "dorm", "leave")).toBe(true);
    },
  );

  it("refuses every other role to record that a resident is back, the read-only roles and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !returnRecorders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "record_dorm_return")).toBe(false);
    }
  });

  it("gives every right on a return only to roles that see dorm leave", () => {
    const rights = [
      "verify_dorm_return",
      "validate_dorm_return",
      "record_dorm_return",
    ] as const;
    for (const role of ROLE_IDS) {
      for (const right of rights) {
        if (!may([role], right)) continue;
        expect(may([role], "view_dorm_leave")).toBe(true);
      }
    }
  });

  it("gives a way to see dorm leave to every role with the tab Perizinan asrama, and to no other", () => {
    for (const role of ROLE_IDS) {
      const sees =
        may([role], "view_dorm_leave") ||
        may([role], "review_dorm_leave") ||
        may([role], "review_sick_dorm_leave") ||
        may([role], "ask_dorm_leave");

      expect(sees).toBe(mayOpenTab([role], "dorm", "leave"));
    }
  });

  const clarificationViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_compliance",
  ];

  it.each(clarificationViewers)(
    "lets %s see the dorm clarifications on Klarifikasi kehadiran",
    (role) => {
      expect(may([role], "view_dorm_clarifications")).toBe(true);
      expect(mayOpenTab([role], "dorm", "clarification")).toBe(true);
    },
  );

  it("refuses every other role to see the dorm clarifications, the other BAM roles and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !clarificationViewers.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining(["bam_household", "bam_health", "student"]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_clarifications")).toBe(false);
    }
  });

  it("gives the right to see the dorm clarifications to exactly the roles with the tab Klarifikasi kehadiran of Asrama", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_dorm_clarifications")).toBe(
        mayOpenTab([role], "dorm", "clarification"),
      );
    }
  });

  it("limits Ketua Program Studi to the dorm clarifications of their own study program", () => {
    const account: AccountForAccess = {
      id: "kaprodi",
      roles: ["head_of_program"],
      studyProgramId: 7,
      studentId: null,
    };

    expect(rowLimitForAction(account, "view_dorm_clarifications")).toEqual({
      kind: "some",
      studyProgramIds: [7],
      menteesOf: [],
      studentIds: [],
    });
  });

  it("lets Mahasiswa ask a clarification of their own dorm absence, from Kegiatan asrama, on a page that asks them to live in the dorm", () => {
    expect(may(["student"], "ask_dorm_clarification")).toBe(true);
    expect(may(["student"], "view_dorm_clarifications")).toBe(false);
    expect(may(["student"], "view_own_dorm_attendance")).toBe(true);
    expect(mayOpenTab(["student"], "dorm", "activities")).toBe(true);
    expect(mayOpenTab(["student"], "dorm", "clarification")).toBe(false);
    expect(needsDormResident(["student"], "dorm")).toBe(true);
  });

  it("refuses every other role to ask a clarification of a dorm absence", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["bam_bphk", "dorm_manager", "head_of_unit"]),
    );
    for (const role of others) {
      expect(may([role], "ask_dorm_clarification")).toBe(false);
    }
  });

  const clarificationCheckers: RoleId[] = [
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_compliance",
  ];

  it.each(clarificationCheckers)(
    "lets %s pass on and reject a dorm clarification",
    (role) => {
      expect(may([role], "verify_dorm_clarification")).toBe(true);
    },
  );

  it("refuses every other role to pass on or reject a dorm clarification, Pengelola Asrama, Kepala Unit and the other BAM roles among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !clarificationCheckers.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "dorm_manager",
        "head_of_unit",
        "bam_household",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "verify_dorm_clarification")).toBe(false);
    }
  });

  it("lets Pengelola Asrama accept and reject a dorm clarification", () => {
    expect(may(["dorm_manager"], "decide_dorm_clarification")).toBe(true);
  });

  it("refuses every other role to accept or reject a dorm clarification, BAM - BPHK, BAM - KI and Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "dorm_manager");
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_compliance",
        "head_of_unit",
        "director",
      ]),
    );
    for (const role of others) {
      expect(may([role], "decide_dorm_clarification")).toBe(false);
    }
  });

  const clarificationFileOpeners: RoleId[] = [
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_compliance",
  ];

  it.each(clarificationFileOpeners)(
    "lets %s open the file of any dorm clarification",
    (role) => {
      expect(may([role], "open_dorm_clarification_files")).toBe(true);
    },
  );

  it("refuses every other role the file of a dorm clarification, the roles that only read and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !clarificationFileOpeners.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "open_dorm_clarification_files")).toBe(false);
    }
  });

  it("gives every right on a dorm clarification, but asking, only to roles that see them", () => {
    const rights = [
      "verify_dorm_clarification",
      "decide_dorm_clarification",
      "open_dorm_clarification_files",
    ] as const;
    for (const role of ROLE_IDS) {
      for (const right of rights) {
        if (!may([role], right)) continue;
        expect(may([role], "view_dorm_clarifications")).toBe(true);
      }
    }
  });

  const violationRecorders: RoleId[] = [
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_compliance",
    ...KEROHANIAN_ROLES,
    "bam_catering",
    "bam_arts_sports",
    "bam_health",
  ];

  it.each(violationRecorders)(
    "lets %s record dorm violations, schedule and cancel their announcement",
    (role) => {
      expect(may([role], "record_dorm_violations")).toBe(true);
      expect(mayOpenTab([role], "dorm", "violations")).toBe(true);
    },
  );

  it("refuses every other role to record dorm violations, BAM - Kerumahtanggaan, Pengelola Asrama, Kepala Unit and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !violationRecorders.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_household",
        "dorm_manager",
        "head_of_unit",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "record_dorm_violations")).toBe(false);
    }
  });

  const violationReaders: RoleId[] = [
    ...violationRecorders,
    "dorm_manager",
    "head_of_unit",
  ];

  it.each(violationReaders)("lets %s see the dorm violations", (role) => {
    expect(may([role], "view_dorm_violations")).toBe(true);
  });

  it("refuses every other role to see the dorm violations, Direktur, Ketua Program Studi, Pengasuh, BAM - Kerumahtanggaan and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !violationReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "director",
        "head_of_program",
        "mentor",
        "bam_household",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_violations")).toBe(false);
      expect(mayOpenTab([role], "dorm", "violations")).toBe(role === "student");
    }
  });

  it("lets Mahasiswa see only their own violations and their dorm's announcement, on a page that asks them to live in the dorm", () => {
    expect(may(["student"], "view_own_dorm_violations")).toBe(true);
    expect(may(["student"], "view_dorm_violations")).toBe(false);
    expect(may(["student"], "record_dorm_violations")).toBe(false);
    expect(mayOpenTab(["student"], "dorm", "violations")).toBe(true);
    expect(needsDormResident(["student"], "dorm")).toBe(true);
    for (const role of ROLE_IDS.filter((each) => each !== "student")) {
      expect(may([role], "view_own_dorm_violations")).toBe(false);
    }
  });

  it("gives the right to record violations only to roles that see them", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "record_dorm_violations")) continue;
      expect(may([role], "view_dorm_violations")).toBe(true);
    }
  });

  const typeManagers: RoleId[] = ["bam_compliance", "bam_kabid_sisfo"];

  it.each(typeManagers)(
    "lets %s manage Jenis pelanggaran and pick the type of an old violation",
    (role) => {
      expect(may([role], "manage_dorm_violation_types")).toBe(true);
      expect(may([role], "record_dorm_violations")).toBe(true);
      expect(mayOpenTab([role], "dorm", "violations")).toBe(true);
    },
  );

  it("refuses every other role to manage Jenis pelanggaran, BAM - BPHK, Pengelola Asrama, Kepala Unit and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !typeManagers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_spiritual",
        "dorm_manager",
        "head_of_unit",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "manage_dorm_violation_types")).toBe(false);
    }
  });

  const proposalSchedulers: RoleId[] = ["bam_compliance", "bam_kabid_sisfo"];

  it.each(proposalSchedulers)(
    "lets %s schedule the violations proposed from Presensi lantai, on the tab Pelanggaran",
    (role) => {
      expect(may([role], "schedule_dorm_violation_proposals")).toBe(true);
      expect(mayOpenTab([role], "dorm", "violations")).toBe(true);
    },
  );

  it("refuses every other role to schedule proposed violations, BAM - BPHK, Pengelola Asrama, Kepala Unit and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !proposalSchedulers.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_spiritual",
        "dorm_manager",
        "head_of_unit",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "schedule_dorm_violation_proposals")).toBe(false);
    }
    expect(ACTION_TITLES.schedule_dorm_violation_proposals).toBe(
      "Menjadwalkan pengumuman usulan pelanggaran dari presensi lantai",
    );
  });

  it("lets only Mahasiswa appeal a violation of their own", () => {
    expect(may(["student"], "appeal_own_dorm_violation")).toBe(true);
    for (const role of ROLE_IDS.filter((each) => each !== "student")) {
      expect(may([role], "appeal_own_dorm_violation")).toBe(false);
    }
  });

  const appealDeciders: RoleId[] = [
    "bam_bphk",
    "bam_kabid_sisfo",
    "bam_compliance",
  ];

  it.each(appealDeciders)(
    "lets %s accept and reject appeals of dorm violations",
    (role) => {
      expect(may([role], "decide_dorm_violation_appeals")).toBe(true);
      expect(may([role], "view_dorm_violations")).toBe(true);
    },
  );

  it("refuses every other role to decide appeals, Pengelola Asrama, Kepala Unit, the other BAM roles and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !appealDeciders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "dorm_manager",
        "head_of_unit",
        "bam_spiritual",
        "bam_catering",
        "bam_arts_sports",
        "bam_health",
        "bam_household",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "decide_dorm_violation_appeals")).toBe(false);
    }
  });

  it("gives Kepala Unit plain titles for the rights of appeals", () => {
    expect(ACTION_TITLES.appeal_own_dorm_violation).toBe(
      "Mengajukan advokasi atas pelanggaran asrama sendiri",
    );
    expect(ACTION_TITLES.decide_dorm_violation_appeals).toContain(
      "advokasi pelanggaran asrama",
    );
  });

  it("lets only Pengelola Asrama schedule calls and issue warning letters", () => {
    expect(may(["dorm_manager"], "issue_dorm_warning_letters")).toBe(true);
    expect(may(["dorm_manager"], "view_dorm_violations")).toBe(true);
    const others = ROLE_IDS.filter((role) => role !== "dorm_manager");
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "bam_bphk",
        "bam_compliance",
        "director",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "issue_dorm_warning_letters")).toBe(false);
    }
  });

  const warningResultReaders: RoleId[] = ["dorm_manager", "head_of_unit"];

  it.each(warningResultReaders)(
    "lets %s read Hasil klarifikasi of a warning letter",
    (role) => {
      expect(may([role], "view_dorm_warning_results")).toBe(true);
      expect(may([role], "view_dorm_violations")).toBe(true);
    },
  );

  it("refuses every other role Hasil klarifikasi, the BAM roles and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !warningResultReaders.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_compliance",
        "bam_spiritual",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_warning_results")).toBe(false);
    }
  });

  it("gives Kepala Unit plain titles for the rights of warning letters", () => {
    expect(ACTION_TITLES.issue_dorm_warning_letters).toBe(
      "Menjadwalkan panggilan klarifikasi dan menerbitkan surat peringatan asrama",
    );
    expect(ACTION_TITLES.view_dorm_warning_results).toBe(
      "Membaca hasil klarifikasi surat peringatan asrama, catatan pengajuan hukuman disiplin, dan tindak lanjutnya",
    );
    expect(ACTION_TITLES.handle_dorm_discipline_proposals).toBe(
      "Menindaklanjuti pengajuan hukuman disiplin dari Pengelola Asrama",
    );
  });

  it("lets only Kepala Unit handle the discipline proposals of Pengelola Asrama, which they also read", () => {
    expect(may(["head_of_unit"], "handle_dorm_discipline_proposals")).toBe(
      true,
    );
    expect(may(["head_of_unit"], "view_dorm_warning_results")).toBe(true);
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toEqual(
      expect.arrayContaining([
        "dorm_manager",
        "discipline_officer",
        "bam_bphk",
        "bam_compliance",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "handle_dorm_discipline_proposals")).toBe(false);
    }
  });

  it("lets only Pengelola Asrama reduce violations and undo a reduction", () => {
    expect(may(["dorm_manager"], "reduce_dorm_violations")).toBe(true);
    expect(may(["dorm_manager"], "view_dorm_violations")).toBe(true);
    const others = ROLE_IDS.filter((role) => role !== "dorm_manager");
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "bam_bphk",
        "bam_compliance",
        "director",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "reduce_dorm_violations")).toBe(false);
    }
  });

  const reductionReaders: RoleId[] = ["dorm_manager", "head_of_unit"];

  it.each(reductionReaders)(
    "lets %s read Riwayat pengurangan pelanggaran",
    (role) => {
      expect(may([role], "view_dorm_violation_reductions")).toBe(true);
      expect(may([role], "view_dorm_violations")).toBe(true);
    },
  );

  it("refuses every other role Riwayat pengurangan pelanggaran, the BAM roles and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !reductionReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_compliance",
        "bam_spiritual",
        "bam_household",
        "director",
        "head_of_program",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_violation_reductions")).toBe(false);
    }
  });

  it("gives Kepala Unit plain titles for the rights of reductions", () => {
    expect(ACTION_TITLES.reduce_dorm_violations).toBe(
      "Mengurangi pelanggaran asrama dan membatalkan pengurangannya",
    );
    expect(ACTION_TITLES.view_dorm_violation_reductions).toBe(
      "Melihat riwayat pengurangan pelanggaran asrama",
    );
  });

  it.each(violationRecorders)(
    "lets %s remove a wrong entry they recorded, on the day of its announcement",
    (role) => {
      expect(may([role], "remove_dorm_violations")).toBe(true);
    },
  );

  it("refuses every role that does not record violations the removal of an entry, Pengelola Asrama, Kepala Unit and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !violationRecorders.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "dorm_manager",
        "head_of_unit",
        "bam_household",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "remove_dorm_violations")).toBe(false);
    }
  });

  const lateRemovers: RoleId[] = ["bam_compliance", "bam_kabid_sisfo"];

  it.each(lateRemovers)(
    "lets %s remove any wrong entry within 7 days of its announcement, and its own on the day",
    (role) => {
      expect(may([role], "remove_dorm_violations")).toBe(true);
      expect(may([role], "remove_any_dorm_violations")).toBe(true);
    },
  );

  it("refuses every other role the removal within 7 days, BAM - BPHK, Pengelola Asrama and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !lateRemovers.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_spiritual",
        "dorm_manager",
        "head_of_unit",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "remove_any_dorm_violations")).toBe(false);
    }
  });

  it.each(reductionReaders)("lets %s read Riwayat penghapusan", (role) => {
    expect(may([role], "view_dorm_violation_removals")).toBe(true);
    expect(may([role], "view_dorm_violations")).toBe(true);
  });

  it("refuses every other role Riwayat penghapusan, the BAM roles and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !reductionReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_compliance",
        "bam_kabid_sisfo",
        "director",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_violation_removals")).toBe(false);
    }
    expect(ACTION_TITLES.view_dorm_violation_removals).toBe(
      "Melihat riwayat penghapusan pelanggaran asrama",
    );
  });

  it("gives Kepala Unit plain titles for the rights of removals", () => {
    expect(ACTION_TITLES.remove_dorm_violations).toBe(
      "Menghapus pelanggaran asrama salah input yang dicatatnya sendiri, pada hari pengumumannya",
    );
    expect(ACTION_TITLES.remove_any_dorm_violations).toBe(
      "Menghapus pelanggaran asrama salah input dalam 7 hari sejak diumumkan",
    );
  });

  const fileUploaders: RoleId[] = ["bam_compliance", "bam_kabid_sisfo"];

  it.each(fileUploaders)(
    "lets %s upload a violation file of BAM vercel and cancel an upload",
    (role) => {
      expect(may([role], "upload_dorm_violation_files")).toBe(true);
      expect(mayOpenTab([role], "dorm", "violations")).toBe(true);
    },
  );

  it("refuses every other role the violation file, BAM - BPHK, Pengelola Asrama, Kepala Unit and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !fileUploaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_bphk",
        "bam_spiritual",
        "dorm_manager",
        "head_of_unit",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "upload_dorm_violation_files")).toBe(false);
    }
    expect(ACTION_TITLES.upload_dorm_violation_files).toBe(
      "Mengunggah berkas pelanggaran asrama dari BAM vercel dan membatalkan unggahan dalam 7 hari, dan mengunggah berkas tindak lanjut mingguannya",
    );
  });

  it("lets only BAM - KI, BAM - Kabid Sisfo and Pengelola Asrama close a follow-up not carried out", () => {
    const closers = ROLE_IDS.filter((role) =>
      may([role], "close_dorm_follow_ups"),
    );

    expect([...closers].sort()).toEqual([
      "bam_compliance",
      "bam_kabid_sisfo",
      "dorm_manager",
    ]);
  });

  const dashboardReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "dorm_manager",
    ...BAM_ACTIVITY_ROLES,
  ];

  it.each(dashboardReaders)("lets %s see Dashboard asrama", (role) => {
    expect(may([role], "view_dorm_dashboard")).toBe(true);
  });

  it("refuses every other role Dashboard asrama, Mahasiswa, Pengasuh, Konselor and Pegawai UPK among them", () => {
    const others = ROLE_IDS.filter((role) => !dashboardReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["student", "mentor", "counsellor", "upk_staff"]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_dashboard")).toBe(false);
    }
  });

  it("gives the right to see Dashboard asrama to every role with its tab, and to no other", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_dorm_dashboard")).toBe(
        mayOpenTab([role], "dorm", "overview"),
      );
    }
  });

  const dashboardNameReaders: RoleId[] = [
    "dorm_manager",
    "bam_bphk",
    "bam_kabid_sisfo",
    "head_of_unit",
    "director",
    "head_of_program",
  ];

  it.each(dashboardNameReaders)(
    "lets %s see who is out of the dorm on Dashboard asrama, as on Perizinan asrama",
    (role) => {
      expect(may([role], "view_dorm_dashboard_names")).toBe(true);
      expect(may([role], "view_dorm_dashboard")).toBe(true);
      expect(may([role], "view_dorm_leave")).toBe(true);
    },
  );

  it("refuses every other role the names on Dashboard asrama, the other BAM roles among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !dashboardNameReaders.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_compliance",
        "bam_household",
        "bam_spiritual",
        "bam_catering",
        "bam_arts_sports",
        "bam_health",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_dashboard_names")).toBe(false);
    }
  });

  it("gives Kepala Unit plain titles for the rights of Dashboard asrama", () => {
    expect(ACTION_TITLES.view_dorm_dashboard).toBe("Melihat dashboard asrama");
    expect(ACTION_TITLES.view_dorm_dashboard_names).toBe(
      "Melihat nama, tujuan, dan kamar penghuni yang sedang di luar asrama di dashboard asrama",
    );
  });

  const physicalReaders: RoleId[] = [
    "dorm_manager",
    "head_of_unit",
    "director",
    "head_of_program",
    "bam_health",
    "bam_bphk",
    "bam_kabid_sisfo",
  ];

  it.each(physicalReaders)(
    "lets %s see Kesehatan jasmani penghuni on Dashboard asrama, as it opens Kesehatan and the dashboard",
    (role) => {
      expect(may([role], "view_dorm_dashboard_physical")).toBe(true);
      expect(may([role], "view_dorm_dashboard")).toBe(true);
      expect(mayOpenTab([role], "dorm", "health")).toBe(true);
    },
  );

  it("refuses Kesehatan jasmani penghuni to every other role, the other BAM roles and Pengasuh among them", () => {
    const others = ROLE_IDS.filter((role) => !physicalReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining([
        "bam_compliance",
        "bam_household",
        "bam_spiritual",
        "bam_catering",
        "bam_arts_sports",
        "mentor",
        "student",
        "counsellor",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_dashboard_physical")).toBe(false);
    }
  });

  const physicalNameReaders: RoleId[] = [
    "dorm_manager",
    "head_of_unit",
    "bam_health",
    "bam_bphk",
    "bam_kabid_sisfo",
  ];

  it.each(physicalNameReaders)(
    "lets %s see the residents who need care on Dashboard asrama, as it reads the list on Kesehatan",
    (role) => {
      expect(may([role], "view_dorm_dashboard_physical_names")).toBe(true);
      expect(may([role], "view_dorm_dashboard_physical")).toBe(true);
      expect(may([role], "view_dorm_health_notes")).toBe(true);
    },
  );

  it("refuses the residents who need care on Dashboard asrama to every other role, Direktur and Ketua Program Studi among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !physicalNameReaders.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining(["director", "head_of_program", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_dashboard_physical_names")).toBe(false);
    }
  });

  const mentalReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
  ];

  it.each(mentalReaders)(
    "lets %s see Kesehatan mental penghuni on Dashboard asrama, as it counts screenings on Penilaian",
    (role) => {
      expect(may([role], "view_dorm_dashboard_mental")).toBe(true);
      expect(may([role], "view_dorm_dashboard")).toBe(true);
      expect(may([role], "view_mental_health_screening_count")).toBe(true);
    },
  );

  it("refuses Kesehatan mental penghuni to every other role, Pengelola Asrama and every BAM role among them", () => {
    const others = ROLE_IDS.filter((role) => !mentalReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["dorm_manager", ...BAM_ROLES, "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "view_dorm_dashboard_mental")).toBe(false);
    }
  });

  it("gives Kepala Unit plain titles for the rights of the health panels of Dashboard asrama", () => {
    expect(ACTION_TITLES.view_dorm_dashboard_physical).toBe(
      "Melihat kesehatan jasmani penghuni di dashboard asrama: jumlah per kategori dan per asrama, tanpa nama",
    );
    expect(ACTION_TITLES.view_dorm_dashboard_physical_names).toBe(
      "Melihat nama, kamar, dan catatan kesehatan terakhir penghuni yang perlu perhatian dan tindak lanjut medis di dashboard asrama",
    );
    expect(ACTION_TITLES.view_dorm_dashboard_mental).toBe(
      "Melihat kesehatan mental penghuni di dashboard asrama: rekap anonim per tingkat dan jumlah sesi konseling 30 hari terakhir, tanpa nama",
    );
  });

  it("gives a way to see violations to every role with the tab Pelanggaran, and to no other", () => {
    for (const role of ROLE_IDS) {
      const reads =
        may([role], "view_dorm_violations") ||
        may([role], "view_own_dorm_violations");
      expect(reads).toBe(mayOpenTab([role], "dorm", "violations"));
    }
  });

  const detailReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
  ];

  it.each(detailReaders)("lets %s read a student's detail", (role) => {
    expect(may([role], "view_student_detail")).toBe(true);
  });

  it("refuses every other role to read a student's detail", () => {
    const others = ROLE_IDS.filter((role) => !detailReaders.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - detailReaders.length);
    for (const role of others) {
      expect(may([role], "view_student_detail")).toBe(false);
    }
  });

  it.each(["upk_staff", "student", "counsellor"] as const)(
    "refuses %s to read a student's detail",
    (role) => {
      expect(may([role], "view_student_detail")).toBe(false);
    },
  );

  it("gives the right to read a student's detail to every role with Mahasiswa", () => {
    for (const role of ROLE_IDS) {
      if (!mayOpenPage([role], "students")) continue;
      expect(may([role], "view_student_detail")).toBe(true);
    }
  });

  it("gives Pengasuh a student's detail without the Mahasiswa menu, and no other role one without the other", () => {
    const withoutMenu = ROLE_IDS.filter(
      (role) =>
        may([role], "view_student_detail") && !mayOpenPage([role], "students"),
    );

    expect(withoutMenu).toEqual(["mentor"]);
    expect(paths(pagesFor(["mentor"]))).not.toContain("mahasiswa");
  });

  it("opens Pengasuh the detail of their own mentees only, whatever wide role they also hold", () => {
    const own = {
      kind: "some",
      studyProgramIds: [],
      menteesOf: ["account-1"],
      studentIds: [],
    };
    const wideWithoutDetail = ROLE_IDS.filter(
      (role) =>
        ROLES[role].rows === "all" && !may([role], "view_student_detail"),
    );

    expect(wideWithoutDetail).toContain("upk_staff");
    for (const role of ["mentor", ...wideWithoutDetail] as RoleId[]) {
      const account = {
        id: "account-1",
        roles: ["mentor", role] as RoleId[],
        studyProgramId: null,
        studentId: null,
      };

      expect(rowLimitForAction(account, "view_student_detail")).toEqual(own);
    }
  });

  it("gives every role that reads mentoring notes the detail the notes are shown in", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "view_mentoring_notes")) continue;
      expect(may([role], "view_student_detail")).toBe(true);
    }
  });

  const characterPanelReaders: RoleId[] = [...detailReaders, "assessor"];

  it.each(characterPanelReaders)(
    "lets %s see Capaian karakter and Nilai karakter in a student's detail",
    (role) => {
      expect(may([role], "view_student_character_panels")).toBe(true);
    },
  );

  it("refuses the character panels of a student's detail to every other role, Konselor, Pegawai UPK and Mahasiswa among them", () => {
    expect(ACTION_TITLES.view_student_character_panels).toContain(
      "detail mahasiswa",
    );
    expect(ACTION_TITLES.view_student_character_panels).toContain(
      "riwayat per semester",
    );
    const others = ROLE_IDS.filter(
      (role) => !characterPanelReaders.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining(["counsellor", "upk_staff", "student"]),
    );
    for (const role of others) {
      expect(may([role], "view_student_character_panels")).toBe(false);
    }
  });

  it("keeps the character panels of Ketua Program Studi and Pengasuh to their own rows, and gives Penilai Mahasiswa every student", () => {
    const account = {
      id: "m",
      roles: ["head_of_program", "mentor"] as RoleId[],
      studyProgramId: 7,
      studentId: null,
    };
    expect(rowLimitForAction(account, "view_student_character_panels")).toEqual(
      { kind: "some", studyProgramIds: [7], menteesOf: ["m"], studentIds: [] },
    );
    expect(
      rowLimitForAction(
        { ...account, roles: ["assessor"] },
        "view_student_character_panels",
      ),
    ).toEqual({ kind: "all" });
  });

  it.each(detailReaders)(
    "lets %s see Kesehatan jasmani in a student's detail",
    (role) => {
      expect(may([role], "view_student_fitness_panel")).toBe(true);
    },
  );

  it("refuses Kesehatan jasmani in a student's detail to every other role, Penilai Mahasiswa and Konselor among them", () => {
    expect(ACTION_TITLES.view_student_fitness_panel).toContain(
      "detail mahasiswa",
    );
    const others = ROLE_IDS.filter((role) => !detailReaders.includes(role));
    expect(others).toEqual(
      expect.arrayContaining(["assessor", "counsellor", "student"]),
    );
    for (const role of others) {
      expect(may([role], "view_student_fitness_panel")).toBe(false);
    }
  });

  const fitnessNoteReaders: RoleId[] = ["head_of_unit", "mentor"];

  it.each(fitnessNoteReaders)(
    "lets %s read the note text of Kesehatan jasmani in a student's detail",
    (role) => {
      expect(may([role], "view_student_fitness_notes")).toBe(true);
    },
  );

  it("refuses the note text of Kesehatan jasmani in a student's detail to every other role, Direktur, Ketua Program Studi and Penilai Mahasiswa among them", () => {
    expect(ACTION_TITLES.view_student_fitness_notes).toContain(
      "detail mahasiswa",
    );
    const others = ROLE_IDS.filter(
      (role) => !fitnessNoteReaders.includes(role),
    );
    expect(others).toEqual(
      expect.arrayContaining([
        "director",
        "head_of_program",
        "assessor",
        "counsellor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "view_student_fitness_notes")).toBe(false);
    }
  });

  it("gives the note text of Kesehatan jasmani only to roles that see its panel", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "view_student_fitness_notes")) continue;
      expect(may([role], "view_student_fitness_panel")).toBe(true);
    }
  });

  it("lets Kepala Unit see the floor and the room of a student", () => {
    expect(may(["head_of_unit"], "view_student_room")).toBe(true);
  });

  it("refuses every other role the floor and the room of a student", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "view_student_room")).toBe(false);
    }
  });

  it.each(["director", "head_of_program", "dorm_manager"] as const)(
    "refuses %s the floor and the room of a student",
    (role) => {
      expect(may([role], "view_student_room")).toBe(false);
    },
  );

  const groupViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "upk_staff",
  ];

  it.each(groupViewers)("lets %s see the kelompok pengasuhan", (role) => {
    expect(may([role], "view_mentor_groups")).toBe(true);
  });

  it("refuses every other role to see the kelompok pengasuhan", () => {
    const others = ROLE_IDS.filter((role) => !groupViewers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - groupViewers.length);
    for (const role of others) {
      expect(may([role], "view_mentor_groups")).toBe(false);
    }
  });

  it.each(["mentor", "student"] as const)(
    "refuses %s to see the kelompok pengasuhan and to open Pengasuh",
    (role) => {
      expect(may([role], "view_mentor_groups")).toBe(false);
      expect(mayOpenPage([role], "mentors")).toBe(false);
      expect(mayOpenTab([role], "mentors", "groups")).toBe(false);
    },
  );

  it("gives the right to see the kelompok pengasuhan to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_mentor_groups")).toBe(
        mayOpenTab([role], "mentors", "groups"),
      );
    }
  });

  const mentorViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "upk_staff",
  ];

  it.each(mentorViewers)("lets %s see the list of mentors", (role) => {
    expect(may([role], "view_mentors")).toBe(true);
  });

  it("refuses every other role to see the list of mentors", () => {
    const others = ROLE_IDS.filter((role) => !mentorViewers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - mentorViewers.length);
    for (const role of others) {
      expect(may([role], "view_mentors")).toBe(false);
    }
  });

  it.each(["mentor", "student"] as const)(
    "refuses %s to see the list of mentors and to open its tab",
    (role) => {
      expect(may([role], "view_mentors")).toBe(false);
      expect(mayOpenPage([role], "mentors")).toBe(false);
      expect(mayOpenTab([role], "mentors", "mentors")).toBe(false);
    },
  );

  it("gives the right to see the list of mentors to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_mentors")).toBe(
        mayOpenTab([role], "mentors", "mentors"),
      );
    }
  });

  const assignmentViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "upk_staff",
  ];

  it.each(assignmentViewers)("lets %s see the penetapan", (role) => {
    expect(may([role], "view_cohort_assignments")).toBe(true);
  });

  it("refuses every other role to see the penetapan", () => {
    const others = ROLE_IDS.filter((role) => !assignmentViewers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - assignmentViewers.length);
    for (const role of others) {
      expect(may([role], "view_cohort_assignments")).toBe(false);
    }
  });

  it("gives the right to see the penetapan to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_cohort_assignments")).toBe(
        mayOpenTab([role], "mentors", "new_cohort"),
      );
    }
  });

  const assignmentPreparers: RoleId[] = ["head_of_unit", "upk_staff"];

  it.each(assignmentPreparers)("lets %s prepare a penetapan", (role) => {
    expect(may([role], "prepare_cohort_assignments")).toBe(true);
  });

  it("refuses every other role to prepare a penetapan", () => {
    const others = ROLE_IDS.filter(
      (role) => !assignmentPreparers.includes(role),
    );
    expect(others.length).toBe(ROLE_IDS.length - assignmentPreparers.length);
    for (const role of others) {
      expect(may([role], "prepare_cohort_assignments")).toBe(false);
    }
  });

  it.each(["director", "head_of_program", "mentor"] as const)(
    "refuses %s to prepare and to fix a penetapan",
    (role) => {
      expect(may([role], "prepare_cohort_assignments")).toBe(false);
      expect(may([role], "fix_cohort_assignments")).toBe(false);
    },
  );

  it("lets Kepala Unit fix and cancel a penetapan", () => {
    expect(may(["head_of_unit"], "fix_cohort_assignments")).toBe(true);
  });

  it("refuses every other role to fix and cancel a penetapan, Pegawai UPK among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toContain("upk_staff");
    for (const role of others) {
      expect(may([role], "fix_cohort_assignments")).toBe(false);
    }
  });

  it("lets every role that may fix a penetapan prepare it, and every role that may prepare it see it", () => {
    for (const role of ROLE_IDS) {
      if (may([role], "fix_cohort_assignments")) {
        expect(may([role], "prepare_cohort_assignments")).toBe(true);
      }
      if (may([role], "prepare_cohort_assignments")) {
        expect(may([role], "view_cohort_assignments")).toBe(true);
      }
    }
  });

  const evaluationViewers: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "upk_staff",
  ];

  it.each(evaluationViewers)(
    "lets %s see the evaluations of mentors",
    (role) => {
      expect(may([role], "view_mentor_evaluations")).toBe(true);
    },
  );

  it("refuses every other role to see the evaluations of mentors, Pengasuh among them", () => {
    const others = ROLE_IDS.filter((role) => !evaluationViewers.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - evaluationViewers.length);
    expect(others).toContain("mentor");
    for (const role of others) {
      expect(may([role], "view_mentor_evaluations")).toBe(false);
    }
  });

  it("gives the right to see the evaluations of mentors to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_mentor_evaluations")).toBe(
        mayOpenTab([role], "mentors", "replacement"),
      );
    }
  });

  it("lets Kepala Unit evaluate a mentor", () => {
    expect(may(["head_of_unit"], "evaluate_mentors")).toBe(true);
  });

  it("refuses every other role to evaluate a mentor, Pegawai UPK among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toContain("upk_staff");
    expect(others).toContain("director");
    for (const role of others) {
      expect(may([role], "evaluate_mentors")).toBe(false);
    }
  });

  it("lets every role that may evaluate a mentor see the evaluations", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "evaluate_mentors")) continue;
      expect(may([role], "view_mentor_evaluations")).toBe(true);
    }
  });

  it("lets Kepala Unit replace the mentor of a group", () => {
    expect(may(["head_of_unit"], "replace_mentors")).toBe(true);
  });

  it("refuses every other role to replace a mentor, those who read the replacements among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toContain("director");
    expect(others).toContain("head_of_program");
    expect(others).toContain("upk_staff");
    expect(others).toContain("mentor");
    for (const role of others) {
      expect(may([role], "replace_mentors")).toBe(false);
    }
  });

  it("lets every role that may replace a mentor open the tab and see the groups, the mentors and their evaluations", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "replace_mentors")) continue;
      expect(mayOpenTab([role], "mentors", "replacement")).toBe(true);
      expect(may([role], "view_mentor_groups")).toBe(true);
      expect(may([role], "view_mentors")).toBe(true);
      expect(may([role], "view_mentor_evaluations")).toBe(true);
    }
  });

  it("names the right to replace a mentor in words for the list of rights", () => {
    expect(ACTION_TITLES.replace_mentors).toBe(
      "Menetapkan dan membatalkan penggantian pengasuh",
    );
  });

  it("lets Kepala Unit manage the survey periods", () => {
    expect(may(["head_of_unit"], "manage_survey_periods")).toBe(true);
  });

  it("refuses every other role to manage the survey periods, those who read the tab among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toContain("director");
    expect(others).toContain("head_of_program");
    expect(others).toContain("upk_staff");
    expect(others).toContain("mentor");
    expect(others).toContain("student");
    for (const role of others) {
      expect(may([role], "manage_survey_periods")).toBe(false);
    }
  });

  it("lets every role that may manage the survey periods open their tab", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "manage_survey_periods")) continue;
      expect(mayOpenTab([role], "mentors", "student_survey")).toBe(true);
    }
  });

  it("names the right to manage the survey periods in words for the list of rights", () => {
    expect(ACTION_TITLES.manage_survey_periods).toBe(
      "Membuka, mengubah, menutup, dan membatalkan periode evaluasi oleh mahasiswa",
    );
  });

  it("opens the tab Evaluasi oleh mahasiswa to Kepala Unit, Direktur, Ketua Program Studi and Pegawai UPK only", () => {
    const openers: RoleId[] = [
      "head_of_unit",
      "director",
      "head_of_program",
      "upk_staff",
    ];
    for (const role of ROLE_IDS) {
      expect(mayOpenTab([role], "mentors", "student_survey")).toBe(
        openers.includes(role),
      );
    }
  });

  it("refuses the tab Evaluasi oleh mahasiswa to Pengasuh and Mahasiswa, alone or together", () => {
    expect(mayOpenTab(["mentor"], "mentors", "student_survey")).toBe(false);
    expect(mayOpenTab(["student"], "mentors", "student_survey")).toBe(false);
    expect(mayOpenTab(["mentor", "student"], "mentors", "student_survey")).toBe(
      false,
    );
  });

  it("gives no survey period to manage to an account whose roles only read the tab", () => {
    expect(may(["head_of_program", "upk_staff"], "manage_survey_periods")).toBe(
      false,
    );
  });

  it("lets Mahasiswa answer the satisfaction survey for themselves, on Profil saya", () => {
    expect(may(["student"], "answer_own_survey")).toBe(true);
    expect(mayOpenPage(["student"], "profile")).toBe(true);
  });

  it("refuses every other role to answer the survey, Kepala Unit, Pengasuh and the roles that read the tab among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining([
        "head_of_unit",
        "director",
        "head_of_program",
        "upk_staff",
        "mentor",
      ]),
    );
    for (const role of others) {
      expect(may([role], "answer_own_survey")).toBe(false);
    }
  });

  it("names the right to answer the survey in words for the list of rights", () => {
    expect(ACTION_TITLES.answer_own_survey).toBe(
      "Mengisi dan mengubah survei kepuasan pengasuhan sendiri",
    );
  });

  const surveyResultReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "upk_staff",
  ];

  it("lets Kepala Unit, Direktur, Ketua Program Studi and Pegawai UPK read the survey results per group", () => {
    for (const role of surveyResultReaders) {
      expect(may([role], "view_survey_results")).toBe(true);
    }
  });

  it("refuses the survey results per group to every other role, Pengasuh and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter(
      (role) => !surveyResultReaders.includes(role),
    );
    expect(others).toEqual(expect.arrayContaining(["mentor", "student"]));
    for (const role of others) {
      expect(may([role], "view_survey_results")).toBe(false);
    }
  });

  it("gives the survey results per group only to roles that open their tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_survey_results")).toBe(
        mayOpenTab([role], "mentors", "student_survey"),
      );
    }
  });

  it("limits Ketua Program Studi to the groups of their program when reading the survey results", () => {
    expect(ROLES.head_of_program.rows).toBe("own_program");
  });

  it("lets Kepala Unit fix the survey results into the evaluation history", () => {
    expect(may(["head_of_unit"], "fix_survey_results")).toBe(true);
  });

  it("refuses every other role to fix the survey results, those who read them among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toEqual(
      expect.arrayContaining([
        "director",
        "head_of_program",
        "upk_staff",
        "mentor",
        "student",
      ]),
    );
    for (const role of others) {
      expect(may([role], "fix_survey_results")).toBe(false);
    }
  });

  it("lets every role that may fix the survey results read them and the evaluations of mentors", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "fix_survey_results")) continue;
      expect(may([role], "view_survey_results")).toBe(true);
      expect(may([role], "view_mentor_evaluations")).toBe(true);
    }
  });

  it("names the right to fix the survey results in words for the list of rights", () => {
    expect(ACTION_TITLES.fix_survey_results).toBe(
      "Menetapkan hasil evaluasi oleh mahasiswa ke riwayat evaluasi pengasuh",
    );
  });

  it("names the right to read the survey results in words for the list of rights", () => {
    expect(ACTION_TITLES.view_survey_results).toBe(
      "Melihat hasil evaluasi oleh mahasiswa per kelompok, tanpa jawaban per orang",
    );
  });

  it("lets every role that sees the evaluations of mentors see the groups and the mentors they are shown with", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "view_mentor_evaluations")) continue;
      expect(may([role], "view_mentor_groups")).toBe(true);
      expect(may([role], "view_mentors")).toBe(true);
    }
  });

  const noteReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
  ];

  it.each(noteReaders)("lets %s read mentoring notes", (role) => {
    expect(may([role], "view_mentoring_notes")).toBe(true);
  });

  it("refuses every other role to read mentoring notes, Pegawai UPK and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !noteReaders.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - noteReaders.length);
    expect(others).toContain("upk_staff");
    expect(others).toContain("student");
    expect(others).toContain("counsellor");
    for (const role of others) {
      expect(may([role], "view_mentoring_notes")).toBe(false);
    }
  });

  it("gives the right to read mentoring notes to every role with the tab Catatan pendampingan", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_mentoring_notes")).toBe(
        mayOpenTab([role], "mentoring", "notes"),
      );
    }
  });

  it("lets Pengasuh write a mentoring note", () => {
    expect(may(["mentor"], "write_mentoring_notes")).toBe(true);
  });

  it("refuses every other role to write a mentoring note, Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "mentor");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    expect(others).toContain("head_of_unit");
    expect(others).toContain("head_of_program");
    for (const role of others) {
      expect(may([role], "write_mentoring_notes")).toBe(false);
    }
  });

  it("lets every role that may write a mentoring note read the notes", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "write_mentoring_notes")) continue;
      expect(may([role], "view_mentoring_notes")).toBe(true);
    }
  });

  const attendanceReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
  ];

  it.each(attendanceReaders)(
    "lets %s read the attendance of mentoring meetings",
    (role) => {
      expect(may([role], "view_mentoring_attendance")).toBe(true);
    },
  );

  it("refuses every other role to read the attendance of mentoring meetings, Pegawai UPK and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !attendanceReaders.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - attendanceReaders.length);
    expect(others).toContain("upk_staff");
    expect(others).toContain("student");
    expect(others).toContain("assessor");
    for (const role of others) {
      expect(may([role], "view_mentoring_attendance")).toBe(false);
    }
  });

  it("gives the right to read attendance to every role with the tab Pertemuan dan daftar hadir", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_mentoring_attendance")).toBe(
        mayOpenTab([role], "mentoring", "meetings"),
      );
    }
  });

  it("lets Pengasuh fill in an attendance list", () => {
    expect(may(["mentor"], "fill_mentoring_attendance")).toBe(true);
  });

  it("refuses every other role to fill in an attendance list, Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "mentor");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    expect(others).toContain("head_of_unit");
    expect(others).toContain("head_of_program");
    for (const role of others) {
      expect(may([role], "fill_mentoring_attendance")).toBe(false);
    }
  });

  it("lets every role that may fill in an attendance list read attendance", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "fill_mentoring_attendance")) continue;
      expect(may([role], "view_mentoring_attendance")).toBe(true);
    }
  });

  const scoreReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
  ];

  it.each(scoreReaders)("lets %s read the mentoring scores", (role) => {
    expect(may([role], "view_mentoring_scores")).toBe(true);
  });

  it("refuses every other role to read the mentoring scores, Pegawai UPK and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => !scoreReaders.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - scoreReaders.length);
    expect(others).toContain("upk_staff");
    expect(others).toContain("student");
    expect(others).toContain("assessor");
    for (const role of others) {
      expect(may([role], "view_mentoring_scores")).toBe(false);
    }
  });

  it("gives the right to read mentoring scores to every role with the tab Nilai pengasuhan", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_mentoring_scores")).toBe(
        mayOpenTab([role], "mentoring", "scores"),
      );
    }
  });

  it("lets Pengasuh give a mentoring score", () => {
    expect(may(["mentor"], "give_mentoring_scores")).toBe(true);
  });

  it("refuses every other role to give a mentoring score, Kepala Unit among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "mentor");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    expect(others).toContain("head_of_unit");
    expect(others).toContain("head_of_program");
    for (const role of others) {
      expect(may([role], "give_mentoring_scores")).toBe(false);
    }
  });

  it("lets Kepala Unit set the indicators of the mentoring score, on Nilai pengasuhan", () => {
    expect(ACTION_TITLES.set_mentoring_indicators).toBe(
      "Mengatur indikator penilaian pengasuhan",
    );
    expect(may(["head_of_unit"], "set_mentoring_indicators")).toBe(true);
    expect(mayOpenTab(["head_of_unit"], "mentoring", "scores")).toBe(true);
  });

  it("refuses every other role to set the indicators of the mentoring score, Pengasuh, Direktur and Ketua Program Studi among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    expect(others).toEqual(
      expect.arrayContaining(["mentor", "director", "head_of_program"]),
    );
    for (const role of others) {
      expect(may([role], "set_mentoring_indicators")).toBe(false);
    }
  });

  it("lets every role that may give a mentoring score read the scores", () => {
    for (const role of ROLE_IDS) {
      if (!may([role], "give_mentoring_scores")) continue;
      expect(may([role], "view_mentoring_scores")).toBe(true);
    }
  });

  it("lets Mahasiswa read their own student record", () => {
    expect(may(["student"], "view_own_profile")).toBe(true);
    expect(mayOpenPage(["student"], "profile")).toBe(true);
  });

  it("refuses every other role to read their own student record", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "view_own_profile")).toBe(false);
    }
  });

  it.each(["head_of_unit", "mentor", "bam_bphk"] as const)(
    "refuses %s to read their own student record and to open Profil saya",
    (role) => {
      expect(may([role], "view_own_profile")).toBe(false);
      expect(mayOpenPage([role], "profile")).toBe(false);
    },
  );

  it("gives the right to read one's own student record to every role with Profil saya", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "view_own_profile")).toBe(
        mayOpenPage([role], "profile"),
      );
    }
  });

  it("lets Mahasiswa read their own character assessment results, on Profil saya", () => {
    expect(may(["student"], "view_own_character_achievement")).toBe(true);
    expect(mayOpenPage(["student"], "profile")).toBe(true);
    expect(ACTION_TITLES.view_own_character_achievement).toBe(
      "Melihat capaian karakter sendiri",
    );
  });

  it("refuses every other role to read their own character assessment results", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["assessor", "head_of_unit", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "view_own_character_achievement")).toBe(false);
    }
  });

  it("lets Mahasiswa read their own character grade, on Profil saya", () => {
    expect(may(["student"], "view_own_character_grade")).toBe(true);
    expect(ACTION_TITLES.view_own_character_grade).toBe(
      "Melihat nilai karakter sendiri",
    );
  });

  it("refuses every other role to read their own character grade", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["assessor", "head_of_unit", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], "view_own_character_grade")).toBe(false);
    }
  });

  it.each([
    ["view_own_discipline_penalties", "Melihat hukuman disiplin sendiri"],
    ["view_own_coaching", "Melihat pembinaan karakter sendiri"],
    ["view_own_mentoring_notes", "Melihat catatan pengasuhan sendiri"],
  ] as const)("lets Mahasiswa %s, on Profil saya", (action, title) => {
    expect(may(["student"], action)).toBe(true);
    expect(ACTION_TITLES[action]).toBe(title);
  });

  it.each([
    "view_own_discipline_penalties",
    "view_own_coaching",
    "view_own_mentoring_notes",
  ] as const)("refuses every other role to %s", (action) => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others).toEqual(
      expect.arrayContaining(["discipline_officer", "head_of_unit", "mentor"]),
    );
    for (const role of others) {
      expect(may([role], action)).toBe(false);
    }
  });

  it("lets Mahasiswa read their own fitness test and health note, on Profil saya", () => {
    expect(may(["student"], "view_own_physical_health")).toBe(true);
    expect(ACTION_TITLES.view_own_physical_health).toBe(
      "Melihat kesehatan jasmani sendiri",
    );
  });

  it("lets Mahasiswa read their own screening and counselling status, on Profil saya", () => {
    expect(may(["student"], "view_own_mental_health")).toBe(true);
    expect(ACTION_TITLES.view_own_mental_health).toBe(
      "Melihat kesehatan mental sendiri",
    );
  });

  it.each(["view_own_physical_health", "view_own_mental_health"] as const)(
    "refuses every other role %s, Kepala Unit and Konselor included",
    (action) => {
      const others = ROLE_IDS.filter((role) => role !== "student");
      expect(others).toEqual(
        expect.arrayContaining([
          "head_of_unit",
          "counsellor",
          "bam_health",
          "mentor",
        ]),
      );
      for (const role of others) {
        expect(may([role], action)).toBe(false);
      }
    },
  );

  it("gives Mahasiswa no right that changes a student record", () => {
    expect(ROLES.student.actions).toEqual([
      "view_own_profile",
      "receive_own_notifications",
      "view_dorm_damage",
      "report_dorm_damage",
      "view_own_character_achievement",
      "view_own_character_grade",
      "view_own_discipline_penalties",
      "view_own_coaching",
      "view_own_mentoring_notes",
      "view_own_physical_health",
      "view_own_mental_health",
      "send_attendance_photo",
      "view_own_dorm_activities",
      "view_own_dorm_attendance",
      "fill_floor_attendance",
      "fill_switched_floor_attendance",
      "see_own_floor_reasons",
      "fill_worship_duty",
      "fill_meal_duty",
      "stand_dorm_guard",
      "ask_dorm_leave",
      "report_dorm_return",
      "ask_dorm_clarification",
      "view_own_dorm_cleaning",
      "send_dorm_cleaning_proof",
      "send_switched_cleaning_proof",
      "view_own_dorm_violations",
      "appeal_own_dorm_violation",
      "view_own_siku",
      "ask_siku_addition",
      "answer_own_counselling_consent",
      "register_own_counselling",
      "view_own_counselling_sessions",
      "evaluate_own_counselling",
      "answer_own_counselling_sharing",
      "answer_own_survey",
      "view_running_announcements",
    ]);
    expect(may(["student"], "input_new_students")).toBe(false);
  });

  it("lets Mahasiswa send an attendance photo, on Kegiatan karakter", () => {
    expect(may(["student"], "send_attendance_photo")).toBe(true);
    expect(mayOpenPage(["student"], "activities")).toBe(true);
  });

  it("refuses every other role to send an attendance photo", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(may([role], "send_attendance_photo")).toBe(false);
    }
  });

  it("lets Pegawai UPK verify attendance, under the name Verifikasi presensi", () => {
    expect(may(["upk_staff"], "verify_attendance")).toBe(true);
    expect(ACTION_TITLES.verify_attendance).toBe("Verifikasi presensi");
  });

  it("refuses every other role to verify attendance, Kepala Unit and Penilai Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "upk_staff");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    expect(others).toContain("head_of_unit");
    expect(others).toContain("assessor");
    for (const role of others) {
      expect(may([role], "verify_attendance")).toBe(false);
    }
  });

  it("lets Penilai Mahasiswa decide clarifications of character activities, under the name of the prototype's list of rights", () => {
    expect(may(["assessor"], "decide_activity_clarifications")).toBe(true);
    expect(ACTION_TITLES.decide_activity_clarifications).toBe(
      "Verifikasi dan validasi klarifikasi kegiatan karakter",
    );
  });

  it("refuses every other role to decide clarifications, Kepala Unit, Pegawai UPK and Mahasiswa among them", () => {
    const others = ROLE_IDS.filter((role) => role !== "assessor");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    expect(others).toEqual(
      expect.arrayContaining(["head_of_unit", "upk_staff", "student"]),
    );
    for (const role of others) {
      expect(may([role], "decide_activity_clarifications")).toBe(false);
    }
  });

  it("lets Pegawai UPK remove validated attendance photos, and no other role, Penilai Mahasiswa among them", () => {
    expect(may(["upk_staff"], "remove_validated_attendance_photos")).toBe(true);
    const others = ROLE_IDS.filter((role) => role !== "upk_staff");
    expect(others).toEqual(
      expect.arrayContaining(["head_of_unit", "assessor", "student"]),
    );
    for (const role of others) {
      expect(may([role], "remove_validated_attendance_photos")).toBe(false);
    }
  });

  it("lets Penilai Mahasiswa remove the attachments of accepted clarifications, and no other role, Pegawai UPK among them", () => {
    expect(may(["assessor"], "remove_accepted_clarification_files")).toBe(true);
    const others = ROLE_IDS.filter((role) => role !== "assessor");
    expect(others).toEqual(
      expect.arrayContaining(["head_of_unit", "upk_staff", "student"]),
    );
    for (const role of others) {
      expect(may([role], "remove_accepted_clarification_files")).toBe(false);
    }
  });

  it("answers no to an action that is not on the list", () => {
    // An action name that may arrive from outside the typed code.
    const unknown = "delete_everything" as Action;
    expect(may(["head_of_unit"], unknown)).toBe(false);
  });

  it("answers no to an account with no roles", () => {
    expect(may([], "manage_users")).toBe(false);
  });

  it.each(ACTIONS)(
    "has a role that may and a role that may not %s",
    (action) => {
      const allowed = ROLE_IDS.filter((role) => may([role], action));
      expect(allowed.length).toBeGreaterThan(0);
      expect(allowed.length).toBeLessThan(ROLE_IDS.length);
    },
  );
});

describe("pagesFor", () => {
  it("gives a mentor the mentor's pages in menu order", () => {
    expect(paths(pagesFor(["mentor"]))).toEqual([
      "dashboard",
      "kurikulum",
      "kegiatan",
      "pengasuhan",
      "penilaian",
      "pembinaan",
      "asrama",
    ]);
  });

  it("joins the pages of two roles, in menu order, without repeats", () => {
    expect(paths(pagesFor(["counsellor", "discipline_officer"]))).toEqual([
      "penilaian",
      "konseling",
      "pembinaan",
    ]);
  });

  it("gives no pages to an account with no roles", () => {
    expect(pagesFor([])).toEqual([]);
  });

  it("puts Profil saya first for a student, the page they land on", () => {
    expect(pagesFor(["student"])[0]?.path).toBe("saya");
  });

  it.each(BAM_ROLES)(
    "puts Profil saya first for a student who is also %s, with that role's pages after it",
    (role) => {
      const pages = paths(pagesFor(["student", role]));

      expect(pages[0]).toBe("saya");
      expect(pages).toEqual(expect.arrayContaining(paths(pagesFor([role]))));
    },
  );
});

describe("firstPageFor", () => {
  it("lands Penilai Mahasiswa on Penilaian", () => {
    expect(firstPageFor(["assessor"])?.path).toBe("penilaian");
  });

  it("keeps Kegiatan karakter before Penilaian in the menu of Penilai Mahasiswa", () => {
    expect(paths(pagesFor(["assessor"]))).toEqual(["kegiatan", "penilaian"]);
  });

  it("opens Penilaian on Penilaian karakter for Penilai Mahasiswa", () => {
    expect(tabsFor(["assessor"], "assessment")[0]?.id).toBe("character");
  });

  it("lands every other role on the first page of its menu", () => {
    const others = ROLE_IDS.filter((role) => role !== "assessor");
    expect(others.length).toBeGreaterThan(0);
    for (const role of others) {
      expect(firstPageFor([role])).toEqual(pagesFor([role])[0]);
    }
  });

  it.each([
    ["student", "saya"],
    ["head_of_unit", "dashboard"],
    ["counsellor", "penilaian"],
    ["dorm_manager", "tugas"],
  ] as const)("lands %s on %s", (role, path) => {
    expect(firstPageFor([role])?.path).toBe(path);
  });

  it("lands no page for an account with no roles", () => {
    expect(firstPageFor([])).toBeUndefined();
  });

  it("lands Pegawai UPK who is also Konselor on Kurikulum", () => {
    expect(firstPageFor(["upk_staff", "counsellor"])?.path).toBe("kurikulum");
  });

  it.each(BAM_ROLES)(
    "lands a student who is also %s on Profil saya",
    (role) => {
      expect(firstPageFor(["student", role])?.path).toBe("saya");
    },
  );

  it("lands Penilai Mahasiswa who is also Konselor on Penilaian", () => {
    expect(firstPageFor(["assessor", "counsellor"])?.path).toBe("penilaian");
  });
});

describe("needsDormResident", () => {
  it("opens Asrama to Mahasiswa only for a dorm resident", () => {
    expect(needsDormResident(["student"], "dorm")).toBe(true);
  });

  it("opens the other pages of Mahasiswa to every student", () => {
    for (const page of ROLES.student.pages) {
      if (page === "dorm") continue;
      expect(needsDormResident(["student"], page)).toBe(false);
    }
  });

  it("asks no other role to live in the dorm", () => {
    const others = ROLE_IDS.filter((role) => role !== "student");
    for (const role of others) {
      expect(needsDormResident([role], "dorm")).toBe(false);
    }
  });

  it("opens Asrama to a student who also holds a dorm role", () => {
    expect(needsDormResident(["student", "bam_bphk"], "dorm")).toBe(false);
  });
});

describe("pagesForAccount", () => {
  it("shows Asrama to a student who lives in the dorm", () => {
    expect(paths(pagesForAccount(["student"], true))).toContain("asrama");
  });

  it("hides Asrama from a student who does not live in the dorm", () => {
    expect(paths(pagesForAccount(["student"], false))).toEqual([
      "saya",
      "kegiatan",
      "penilaian",
      "konseling",
    ]);
  });

  it("shows Asrama to a dorm role wherever the account lives", () => {
    expect(paths(pagesForAccount(["dorm_manager"], false))).toContain("asrama");
    expect(
      paths(pagesForAccount(["student", "bam_household"], false)),
    ).toContain("asrama");
  });
});

describe("tabsFor", () => {
  it("gives a role only its own tabs, in the page's order", () => {
    expect(paths(tabsFor(["bam_household"], "dorm"))).toEqual([
      "dash",
      "kegiatan",
      "kamar",
      "bersih",
    ]);
  });

  it("joins the tabs of two roles", () => {
    expect(paths(tabsFor(["counsellor", "assessor"], "assessment"))).toEqual([
      "karakter",
      "asesmen",
      "jasmani",
      "mental",
      "skpm",
      "siku",
    ]);
  });

  it("gives every role that opens Pengasuhan its three tabs, Catatan pendampingan first", () => {
    const openers = ROLE_IDS.filter((role) => mayOpenPage([role], "mentoring"));

    expect(openers).toEqual([
      "head_of_unit",
      "director",
      "head_of_program",
      "mentor",
    ]);
    for (const role of openers) {
      expect(paths(tabsFor([role], "mentoring"))).toEqual([
        "catatan",
        "hadir",
        "nilai",
      ]);
    }
  });

  it("gives Pengguna dan peran only to a role that manages users", () => {
    expect(paths(tabsFor(["head_of_unit"], "settings"))).toContain("pengguna");
    expect(paths(tabsFor(["upk_staff"], "settings"))).toEqual(["mahasiswa"]);
  });

  it("gives Periode akademik to Kepala Unit only", () => {
    expect(paths(tabsFor(["head_of_unit"], "settings"))).toContain("periode");
    const others = ROLE_IDS.filter((role) => role !== "head_of_unit");
    for (const role of others) {
      expect(paths(tabsFor([role], "settings"))).not.toContain("periode");
    }
  });

  const scheduleReaders: RoleId[] = [
    "head_of_unit",
    "director",
    "head_of_program",
    "mentor",
    "upk_staff",
  ];

  it.each(scheduleReaders)("gives %s the tab Kegiatan PPKS", (role) => {
    expect(paths(tabsFor([role], "activities"))).toContain("ppks");
    expect(mayOpenTab([role], "activities", "ppks")).toBe(true);
  });

  it.each(scheduleReaders)(
    "gives %s the tab Kegiatan tambahan, right after Kegiatan PPKS",
    (role) => {
      const tabs = paths(tabsFor([role], "activities"));
      expect(tabs.indexOf("tambahan")).toBe(tabs.indexOf("ppks") + 1);
      expect(mayOpenTab([role], "activities", "extra")).toBe(true);
    },
  );

  it("gives Pegawai UPK the tab Verifikasi presensi, as their first tab of Kegiatan karakter", () => {
    expect(paths(tabsFor(["upk_staff"], "activities"))).toEqual([
      "verifikasi",
      "ppks",
      "tambahan",
    ]);
    expect(mayOpenTab(["upk_staff"], "activities", "verification")).toBe(true);
  });

  it("refuses the tab Verifikasi presensi to every other role", () => {
    const others = ROLE_IDS.filter((role) => role !== "upk_staff");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(mayOpenTab([role], "activities", "verification")).toBe(false);
      expect(paths(tabsFor([role], "activities"))).not.toContain("verifikasi");
    }
  });

  it("gives the right to verify attendance to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "verify_attendance")).toBe(
        mayOpenTab([role], "activities", "verification"),
      );
    }
  });

  it("refuses the tabs Kegiatan PPKS and Kegiatan tambahan to every other role", () => {
    const others = ROLE_IDS.filter((role) => !scheduleReaders.includes(role));
    expect(others.length).toBe(ROLE_IDS.length - scheduleReaders.length);
    for (const role of others) {
      expect(mayOpenTab([role], "activities", "ppks")).toBe(false);
      expect(mayOpenTab([role], "activities", "extra")).toBe(false);
    }
  });

  it("leaves Mahasiswa on Kegiatan karakter without a tab: the page itself is theirs", () => {
    expect(mayOpenPage(["student"], "activities")).toBe(true);
    expect(tabsFor(["student"], "activities")).toEqual([]);
    expect(mayOpenTab(["student"], "activities", "ppks")).toBe(false);
  });

  it("gives Penilai Mahasiswa the tab Klarifikasi kehadiran as their only tab of Kegiatan karakter", () => {
    expect(paths(tabsFor(["assessor"], "activities"))).toEqual(["klarifikasi"]);
    expect(mayOpenTab(["assessor"], "activities", "clarification")).toBe(true);
    expect(mayOpenTab(["assessor"], "activities", "ppks")).toBe(false);
  });

  it("refuses the tab Klarifikasi kehadiran to every other role", () => {
    const others = ROLE_IDS.filter((role) => role !== "assessor");
    expect(others.length).toBe(ROLE_IDS.length - 1);
    for (const role of others) {
      expect(mayOpenTab([role], "activities", "clarification")).toBe(false);
      expect(paths(tabsFor([role], "activities"))).not.toContain("klarifikasi");
    }
  });

  it("gives the right to decide clarifications to every role with its tab", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "decide_activity_clarifications")).toBe(
        mayOpenTab([role], "activities", "clarification"),
      );
    }
  });

  it("gives the tab Kegiatan PPKS to every role that may manage activities", () => {
    const managers = ROLE_IDS.filter((role) =>
      may([role], "manage_activities"),
    );

    expect(managers.length).toBeGreaterThan(0);
    for (const role of managers) {
      expect(mayOpenTab([role], "activities", "ppks")).toBe(true);
    }
  });
});

describe("mayOpenPage and mayOpenTab", () => {
  it("lets a role open its own page and refuses another", () => {
    expect(mayOpenPage(["counsellor"], "counselling")).toBe(true);
    expect(mayOpenPage(["counsellor"], "settings")).toBe(false);
  });

  it("refuses a tab of an allowed page that the role does not have", () => {
    expect(mayOpenTab(["upk_staff"], "settings", "new_students")).toBe(true);
    expect(mayOpenTab(["upk_staff"], "settings", "users")).toBe(false);
  });
});

describe("rowLimitForAction and rowLimitForPage", () => {
  const EVERY_ROW = { kind: "all" };

  function account(
    roles: RoleId[],
    studyProgramId: number | null = null,
  ): AccountForAccess {
    return { id: "account-1", roles, studyProgramId, studentId: null };
  }

  function onlyPrograms(studyProgramIds: number[]) {
    return { kind: "some", studyProgramIds, menteesOf: [], studentIds: [] };
  }

  const OWN_MENTEES = {
    kind: "some",
    studyProgramIds: [],
    menteesOf: ["account-1"],
    studentIds: [],
  };

  const NO_ROW = onlyPrograms([]);

  /** The roles that see every student row and may not open a student's detail. */
  const WIDE_WITHOUT_DETAIL = ROLE_IDS.filter(
    (role) => ROLES[role].rows === "all" && !may([role], "view_student_detail"),
  );

  it("lets each reader of Penilaian SIKU read only its own students there", () => {
    expect(rowLimitForAction(account(["assessor"]), "view_siku")).toEqual(
      EVERY_ROW,
    );
    expect(rowLimitForAction(account(["director"]), "view_siku")).toEqual(
      EVERY_ROW,
    );
    expect(
      rowLimitForAction(account(["head_of_program"], 7), "view_siku"),
    ).toEqual(onlyPrograms([7]));
    expect(rowLimitForAction(account(["mentor"]), "view_siku")).toEqual(
      OWN_MENTEES,
    );
  });

  it("lets each reader of health notes read only its own students' notes, and Ketua Program Studi none", () => {
    expect(
      rowLimitForAction(account(["head_of_unit"]), "view_health_notes"),
    ).toEqual(EVERY_ROW);
    expect(
      rowLimitForAction(account(["assessor"]), "view_health_notes"),
    ).toEqual(EVERY_ROW);
    expect(rowLimitForAction(account(["mentor"]), "view_health_notes")).toEqual(
      OWN_MENTEES,
    );
    expect(
      rowLimitForAction(account(["head_of_program"], 7), "view_health_notes"),
    ).toEqual(NO_ROW);
  });

  it("keeps Pengasuh who is also Ketua Program Studi to their own mentees' health notes", () => {
    expect(
      rowLimitForAction(
        account(["mentor", "head_of_program"], 7),
        "view_health_notes",
      ),
    ).toEqual(OWN_MENTEES);
  });

  it("lets each reader of the sick residents read only its own students, Pengasuh their own mentees", () => {
    for (const role of [
      "head_of_unit",
      "bam_health",
      "dorm_manager",
      "bam_bphk",
    ] as const) {
      expect(
        rowLimitForAction(account([role]), "view_dorm_health_notes"),
      ).toEqual(EVERY_ROW);
    }
    expect(
      rowLimitForAction(account(["mentor"]), "view_dorm_health_notes"),
    ).toEqual(OWN_MENTEES);
    expect(
      rowLimitForAction(
        account(["head_of_program"], 7),
        "view_dorm_health_notes",
      ),
    ).toEqual(NO_ROW);
  });

  it("counts the residents' health for Ketua Program Studi in their own program only", () => {
    expect(
      rowLimitForAction(account(["director"]), "view_dorm_health_numbers"),
    ).toEqual(EVERY_ROW);
    expect(
      rowLimitForAction(
        account(["head_of_program"], 7),
        "view_dorm_health_numbers",
      ),
    ).toEqual(onlyPrograms([7]));
  });

  it("keeps Pengasuh who is also Ketua Program Studi to their own mentees in the list of sick residents", () => {
    expect(
      rowLimitForAction(
        account(["mentor", "head_of_program"], 7),
        "view_dorm_health_notes",
      ),
    ).toEqual(OWN_MENTEES);
  });

  it("lets each reader of mental health marks read only its own students, Pengasuh their own mentees", () => {
    for (const role of [
      "head_of_unit",
      "bam_health",
      "dorm_manager",
    ] as const) {
      expect(
        rowLimitForAction(account([role]), "view_mental_health_marks"),
      ).toEqual(EVERY_ROW);
    }
    expect(
      rowLimitForAction(account(["mentor"]), "view_mental_health_marks"),
    ).toEqual(OWN_MENTEES);
  });

  it("keeps Pengasuh who is also BAM - BPHK to their own mentees' mental health marks", () => {
    expect(
      rowLimitForAction(
        account(["mentor", "bam_bphk"]),
        "view_mental_health_marks",
      ),
    ).toEqual(OWN_MENTEES);
  });

  it("keeps Pengasuh who is also Konselor to their own mentees on Penilaian SIKU", () => {
    expect(
      rowLimitForAction(account(["mentor", "counsellor"]), "view_siku"),
    ).toEqual(OWN_MENTEES);
  });

  it("gives one role its own rows for an action it allows", () => {
    expect(
      rowLimitForAction(account(["head_of_unit"]), "view_student_detail"),
    ).toEqual(EVERY_ROW);
    expect(
      rowLimitForAction(account(["head_of_program"], 7), "view_student_detail"),
    ).toEqual(onlyPrograms([7]));
  });

  it("gives no row for an action or a page none of the roles allows", () => {
    const staff = account(["upk_staff"]);

    expect(rowLimitForAction(staff, "view_student_detail")).toEqual(NO_ROW);
    expect(rowLimitForPage(staff, "students")).toEqual(NO_ROW);
  });

  it("keeps Ketua Program Studi to their program for the Mahasiswa list and a student's detail, whatever wide role they also hold", () => {
    expect(WIDE_WITHOUT_DETAIL).toEqual(
      expect.arrayContaining([
        "upk_staff",
        "counsellor",
        "assessor",
        "discipline_officer",
        "dorm_manager",
      ]),
    );
    for (const role of WIDE_WITHOUT_DETAIL) {
      const both = account(["head_of_program", role], 7);

      expect(rowLimitForAction(both, "view_student_detail")).toEqual(
        onlyPrograms([7]),
      );
      expect(rowLimitForPage(both, "students")).toEqual(onlyPrograms([7]));
    }
  });

  it("gives Ketua Program Studi who is also Pegawai UPK every group", () => {
    const both = account(["head_of_program", "upk_staff"], 7);

    expect(rowLimitForAction(both, "view_mentor_groups")).toEqual(EVERY_ROW);
  });

  it("keeps Ketua Program Studi who is also Konselor to the groups of their program", () => {
    const both = account(["head_of_program", "counsellor"], 7);

    expect(rowLimitForAction(both, "view_mentor_groups")).toEqual(
      onlyPrograms([7]),
    );
  });

  it("keeps Ketua Program Studi to their program on Dashboard asrama, for its numbers and its names", () => {
    const head = account(["head_of_program"], 7);

    expect(rowLimitForAction(head, "view_dorm_dashboard")).toEqual(
      onlyPrograms([7]),
    );
    expect(rowLimitForAction(head, "view_dorm_dashboard_names")).toEqual(
      onlyPrograms([7]),
    );
  });

  it("keeps Ketua Program Studi to their program in the health panels of Dashboard asrama", () => {
    const head = account(["head_of_program"], 7);

    expect(rowLimitForAction(head, "view_dorm_dashboard_physical")).toEqual(
      onlyPrograms([7]),
    );
    expect(rowLimitForAction(head, "view_dorm_dashboard_mental")).toEqual(
      onlyPrograms([7]),
    );
  });

  it("gives Ketua Program Studi who is also BAM - Kesehatan every resident's physical health, and their own program's mental health only", () => {
    const both = account(["head_of_program", "bam_health"], 7);

    expect(rowLimitForAction(both, "view_dorm_dashboard_physical")).toEqual(
      EVERY_ROW,
    );
    expect(
      rowLimitForAction(both, "view_dorm_dashboard_physical_names"),
    ).toEqual(EVERY_ROW);
    expect(rowLimitForAction(both, "view_dorm_dashboard_mental")).toEqual(
      onlyPrograms([7]),
    );
  });

  it("gives a student who is also BAM - KI the numbers of every resident on Dashboard asrama, and no names", () => {
    const both = account(["student", "bam_compliance"]);

    expect(rowLimitForAction(both, "view_dorm_dashboard")).toEqual(EVERY_ROW);
    expect(rowLimitForAction(both, "view_dorm_dashboard_names")).toEqual(
      NO_ROW,
    );
  });

  it("shows the penetapan to Ketua Program Studi for their program only, and none without a program", () => {
    const head = account(["head_of_program"], 7);
    const withoutProgram = account(["head_of_program"]);

    expect(rowLimitForAction(head, "view_cohort_assignments")).toEqual(
      onlyPrograms([7]),
    );
    expect(
      rowLimitForAction(withoutProgram, "view_cohort_assignments"),
    ).toEqual(NO_ROW);
  });

  it.each(["head_of_unit", "director", "upk_staff"] as const)(
    "shows %s the penetapan of every program studi",
    (role) => {
      expect(
        rowLimitForAction(account([role]), "view_cohort_assignments"),
      ).toEqual(EVERY_ROW);
    },
  );

  it("gives Ketua Program Studi who is also Pegawai UPK every penetapan, to see and to prepare", () => {
    const both = account(["head_of_program", "upk_staff"], 7);

    expect(rowLimitForAction(both, "view_cohort_assignments")).toEqual(
      EVERY_ROW,
    );
    expect(rowLimitForAction(both, "prepare_cohort_assignments")).toEqual(
      EVERY_ROW,
    );
  });

  it("shows the evaluations of mentors to Ketua Program Studi for their program only, and none without a program", () => {
    const head = account(["head_of_program"], 7);
    const withoutProgram = account(["head_of_program"]);

    expect(rowLimitForAction(head, "view_mentor_evaluations")).toEqual(
      onlyPrograms([7]),
    );
    expect(
      rowLimitForAction(withoutProgram, "view_mentor_evaluations"),
    ).toEqual(NO_ROW);
  });

  it.each(["head_of_unit", "director", "upk_staff"] as const)(
    "shows %s the evaluations of mentors of every program studi",
    (role) => {
      expect(
        rowLimitForAction(account([role]), "view_mentor_evaluations"),
      ).toEqual(EVERY_ROW);
    },
  );

  it("keeps Ketua Program Studi who is also Konselor or Pengasuh to the evaluations of their program", () => {
    for (const other of ["counsellor", "mentor"] as const) {
      const both = account(["head_of_program", other], 7);

      expect(rowLimitForAction(both, "view_mentor_evaluations")).toEqual(
        onlyPrograms([7]),
      );
    }
  });

  it("gives no row to evaluate to an account whose roles may not evaluate", () => {
    const both = account(["head_of_program", "upk_staff"], 7);

    expect(rowLimitForAction(both, "evaluate_mentors")).toEqual(NO_ROW);
    expect(
      rowLimitForAction(account(["head_of_unit"]), "evaluate_mentors"),
    ).toEqual(EVERY_ROW);
  });

  it("gives no group to replace the mentor of to an account whose roles may not replace", () => {
    const both = account(["head_of_program", "upk_staff"], 7);

    expect(rowLimitForAction(both, "replace_mentors")).toEqual(NO_ROW);
    expect(
      rowLimitForAction(account(["head_of_unit"]), "replace_mentors"),
    ).toEqual(EVERY_ROW);
  });

  it.each([
    "view_dorm_rooms",
    "view_dorm_companions",
    "view_dorm_activities",
    "view_dorm_attendance",
    "view_dorm_leave",
  ] as const)(
    "keeps Ketua Program Studi who is also Konselor to their program for %s",
    (action) => {
      const both = account(["head_of_program", "counsellor"], 7);

      expect(rowLimitForAction(both, action)).toEqual(onlyPrograms([7]));
    },
  );

  it.each([
    "view_dorm_rooms",
    "view_dorm_companions",
    "view_dorm_activities",
    "view_dorm_attendance",
    "view_dorm_leave",
  ] as const)("joins the rows of two roles that both allow %s", (action) => {
    const both = account(["head_of_program", "dorm_manager"], 7);

    expect(rowLimitForAction(both, action)).toEqual(EVERY_ROW);
  });

  it("joins the rows of two roles that both open a page", () => {
    const both = account(["mentor", "head_of_program"], 3);

    expect(rowLimitForPage(both, "mentoring")).toEqual({
      ...OWN_MENTEES,
      studyProgramIds: [3],
    });
  });

  it("keeps Pengasuh to their mentees on a page only Pengasuh opens, whatever wide role they also hold", () => {
    const wideWithoutPage = ROLE_IDS.filter(
      (role) => ROLES[role].rows === "all" && !mayOpenPage([role], "mentoring"),
    );

    expect(wideWithoutPage).toContain("assessor");
    for (const role of wideWithoutPage) {
      const both = account(["mentor", role]);

      expect(rowLimitForPage(both, "mentoring")).toEqual(OWN_MENTEES);
    }
  });

  it("gives each role that reads mentoring notes the notes of its own rows", () => {
    const action = "view_mentoring_notes";

    expect(rowLimitForAction(account(["head_of_unit"]), action)).toEqual(
      EVERY_ROW,
    );
    expect(rowLimitForAction(account(["director"]), action)).toEqual(EVERY_ROW);
    expect(rowLimitForAction(account(["head_of_program"], 7), action)).toEqual(
      onlyPrograms([7]),
    );
    expect(rowLimitForAction(account(["mentor"]), action)).toEqual(OWN_MENTEES);
  });

  it("joins the notes of Pengasuh who is also Ketua Program Studi: own mentees and own program", () => {
    const both = account(["mentor", "head_of_program"], 3);

    expect(rowLimitForAction(both, "view_mentoring_notes")).toEqual({
      ...OWN_MENTEES,
      studyProgramIds: [3],
    });
  });

  it("keeps Pengasuh to the notes of their mentees, whatever wide role without the notes they also hold", () => {
    const wideWithoutNotes = ROLE_IDS.filter(
      (role) =>
        ROLES[role].rows === "all" && !may([role], "view_mentoring_notes"),
    );

    expect(wideWithoutNotes).toEqual(
      expect.arrayContaining(["upk_staff", "counsellor", "dorm_manager"]),
    );
    for (const role of wideWithoutNotes) {
      const both = account(["mentor", role]);

      expect(rowLimitForAction(both, "view_mentoring_notes")).toEqual(
        OWN_MENTEES,
      );
      expect(rowLimitForAction(both, "write_mentoring_notes")).toEqual(
        OWN_MENTEES,
      );
    }
  });

  it("gives no row to write a note for to an account that is not Pengasuh, whatever it reads", () => {
    const readers = account(["head_of_unit", "director", "head_of_program"], 7);

    expect(rowLimitForAction(readers, "write_mentoring_notes")).toEqual(NO_ROW);
  });

  it("lets Pengasuh who is also Kepala Unit write only for their own mentees", () => {
    const both = account(["mentor", "head_of_unit"]);

    expect(rowLimitForAction(both, "view_mentoring_notes")).toEqual(EVERY_ROW);
    expect(rowLimitForAction(both, "write_mentoring_notes")).toEqual(
      OWN_MENTEES,
    );
  });

  it("gives each role that reads attendance the meetings of its own rows", () => {
    const action = "view_mentoring_attendance";

    expect(rowLimitForAction(account(["head_of_unit"]), action)).toEqual(
      EVERY_ROW,
    );
    expect(rowLimitForAction(account(["director"]), action)).toEqual(EVERY_ROW);
    expect(rowLimitForAction(account(["head_of_program"], 7), action)).toEqual(
      onlyPrograms([7]),
    );
    expect(rowLimitForAction(account(["mentor"]), action)).toEqual(OWN_MENTEES);
  });

  it("keeps Pengasuh to the attendance of their own groups, whatever wide role without it they also hold", () => {
    const wideWithoutAttendance = ROLE_IDS.filter(
      (role) =>
        ROLES[role].rows === "all" && !may([role], "view_mentoring_attendance"),
    );

    expect(wideWithoutAttendance).toEqual(
      expect.arrayContaining(["upk_staff", "counsellor", "assessor"]),
    );
    for (const role of wideWithoutAttendance) {
      const both = account(["mentor", role]);

      expect(rowLimitForAction(both, "view_mentoring_attendance")).toEqual(
        OWN_MENTEES,
      );
      expect(rowLimitForAction(both, "fill_mentoring_attendance")).toEqual(
        OWN_MENTEES,
      );
    }
  });

  it("gives no group to fill in to an account that is not Pengasuh, whatever it reads", () => {
    const readers = account(["head_of_unit", "director", "head_of_program"], 7);

    expect(rowLimitForAction(readers, "fill_mentoring_attendance")).toEqual(
      NO_ROW,
    );
  });

  it("lets Pengasuh who is also Kepala Unit read every group and fill in only their own", () => {
    const both = account(["mentor", "head_of_unit"]);

    expect(rowLimitForAction(both, "view_mentoring_attendance")).toEqual(
      EVERY_ROW,
    );
    expect(rowLimitForAction(both, "fill_mentoring_attendance")).toEqual(
      OWN_MENTEES,
    );
  });

  it("gives each role that reads mentoring scores the scores of its own rows", () => {
    const action = "view_mentoring_scores";

    expect(rowLimitForAction(account(["head_of_unit"]), action)).toEqual(
      EVERY_ROW,
    );
    expect(rowLimitForAction(account(["director"]), action)).toEqual(EVERY_ROW);
    expect(rowLimitForAction(account(["head_of_program"], 7), action)).toEqual(
      onlyPrograms([7]),
    );
    expect(rowLimitForAction(account(["mentor"]), action)).toEqual(OWN_MENTEES);
  });

  it("keeps Pengasuh to the scores of their own groups, whatever wide role without them they also hold", () => {
    const wideWithoutScores = ROLE_IDS.filter(
      (role) =>
        ROLES[role].rows === "all" && !may([role], "view_mentoring_scores"),
    );

    expect(wideWithoutScores).toEqual(
      expect.arrayContaining(["upk_staff", "counsellor", "assessor"]),
    );
    for (const role of wideWithoutScores) {
      const both = account(["mentor", role]);

      expect(rowLimitForAction(both, "view_mentoring_scores")).toEqual(
        OWN_MENTEES,
      );
      expect(rowLimitForAction(both, "give_mentoring_scores")).toEqual(
        OWN_MENTEES,
      );
    }
  });

  it("gives no group to score to an account that is not Pengasuh, whatever it reads", () => {
    const readers = account(["head_of_unit", "director", "head_of_program"], 7);

    expect(rowLimitForAction(readers, "give_mentoring_scores")).toEqual(NO_ROW);
  });

  it("lets Pengasuh who is also Kepala Unit read the scores of every group and give them only in their own", () => {
    const both = account(["mentor", "head_of_unit"]);

    expect(rowLimitForAction(both, "view_mentoring_scores")).toEqual(EVERY_ROW);
    expect(rowLimitForAction(both, "give_mentoring_scores")).toEqual(
      OWN_MENTEES,
    );
  });

  it("lets a role that sees every row win over a limited one on a page both open", () => {
    const both = account(["mentor", "assessor"]);

    expect(rowLimitForPage(both, "assessment")).toEqual(EVERY_ROW);
  });

  it("shows Ketua Program Studi with no program nothing", () => {
    const head = account(["head_of_program"]);

    expect(rowLimitForPage(head, "students")).toEqual(NO_ROW);
    expect(rowLimitForAction(head, "view_student_detail")).toEqual(NO_ROW);
  });

  it("keeps a student to their own record on Profil saya, whatever wide role they also hold", () => {
    const wideRoles = ROLE_IDS.filter((role) => ROLES[role].rows === "all");
    const onlyThemselves = { ...NO_ROW, studentIds: ["student-1"] };

    expect(wideRoles).toEqual(
      expect.arrayContaining(["bam_bphk", "head_of_unit", "dorm_manager"]),
    );
    for (const role of wideRoles) {
      const both = { ...account(["student", role]), studentId: "student-1" };

      expect(rowLimitForAction(both, "view_own_profile")).toEqual(
        onlyThemselves,
      );
    }
  });

  it("gives a wide role no row on Profil saya, even with a student record", () => {
    const staff = { ...account(["head_of_unit"]), studentId: "student-1" };

    expect(rowLimitForAction(staff, "view_own_profile")).toEqual(NO_ROW);
  });

  it("keeps a student to their own results, whatever wide role they also hold", () => {
    const both = {
      ...account(["student", "head_of_unit"]),
      studentId: "student-1",
    };
    const staff = { ...account(["assessor"]), studentId: "student-1" };

    expect(rowLimitForAction(both, "view_own_character_achievement")).toEqual({
      ...NO_ROW,
      studentIds: ["student-1"],
    });
    expect(rowLimitForAction(staff, "view_own_character_achievement")).toEqual(
      NO_ROW,
    );
  });

  it("keeps a student to their own grade, whatever wide role they also hold", () => {
    const both = {
      ...account(["student", "head_of_unit"]),
      studentId: "student-1",
    };
    const staff = { ...account(["assessor"]), studentId: "student-1" };

    expect(rowLimitForAction(both, "view_own_character_grade")).toEqual({
      ...NO_ROW,
      studentIds: ["student-1"],
    });
    expect(rowLimitForAction(staff, "view_own_character_grade")).toEqual(
      NO_ROW,
    );
  });

  it.each([
    "view_own_discipline_penalties",
    "view_own_coaching",
    "view_own_mentoring_notes",
  ] as const)(
    "keeps a student to their own records by %s, whatever wide role they also hold",
    (action) => {
      const both = {
        ...account(["student", "head_of_unit"]),
        studentId: "student-1",
      };
      const staff = { ...account(["mentor"]), studentId: "student-1" };

      expect(rowLimitForAction(both, action)).toEqual({
        ...NO_ROW,
        studentIds: ["student-1"],
      });
      expect(rowLimitForAction(staff, action)).toEqual(NO_ROW);
    },
  );

  it.each(["view_own_physical_health", "view_own_mental_health"] as const)(
    "keeps a student to their own records for %s, whatever wide role they also hold",
    (action) => {
      const both = {
        ...account(["student", "head_of_unit", "counsellor"]),
        studentId: "student-1",
      };
      const staff = {
        ...account(["head_of_unit", "counsellor", "bam_health"]),
        studentId: "student-1",
      };

      expect(rowLimitForAction(both, action)).toEqual({
        ...NO_ROW,
        studentIds: ["student-1"],
      });
      expect(rowLimitForAction(staff, action)).toEqual(NO_ROW);
    },
  );

  it("keeps a student to their own attendance, whatever wide role they also hold", () => {
    const both = {
      ...account(["student", "head_of_unit"]),
      studentId: "student-1",
    };
    const staff = { ...account(["upk_staff"]), studentId: "student-1" };

    expect(rowLimitForAction(both, "send_attendance_photo")).toEqual({
      ...NO_ROW,
      studentIds: ["student-1"],
    });
    expect(rowLimitForAction(staff, "send_attendance_photo")).toEqual(NO_ROW);
  });

  it("shows an account with no roles nothing", () => {
    expect(rowLimitForPage(account([]), "students")).toEqual(NO_ROW);
    expect(rowLimitForAction(account([]), "view_dorm_rooms")).toEqual(NO_ROW);
  });

  it("gives every single role the rows of its own rule, for each of its actions and pages", () => {
    const rowsOfRule = {
      all: EVERY_ROW,
      own_program: onlyPrograms([7]),
      own_mentees: OWN_MENTEES,
      self: { ...NO_ROW, studentIds: ["student-1"] },
    };
    for (const role of ROLE_IDS) {
      const alone = { ...account([role], 7), studentId: "student-1" };
      const own = rowsOfRule[ROLES[role].rows];

      for (const action of ROLES[role].actions) {
        expect(rowLimitForAction(alone, action)).toEqual(own);
      }
      for (const page of ROLES[role].pages) {
        expect(rowLimitForPage(alone, page)).toEqual(own);
      }
    }
  });

  it("shows the attendance on Kegiatan PPKS to Ketua Program Studi for their program and to Pengasuh for their mentees only", () => {
    expect(
      rowLimitForTab(account(["head_of_program"], 7), "activities", "ppks"),
    ).toEqual(onlyPrograms([7]));
    expect(rowLimitForTab(account(["mentor"]), "activities", "ppks")).toEqual(
      OWN_MENTEES,
    );
  });

  it.each(["head_of_unit", "director", "upk_staff"] as const)(
    "shows %s the attendance on Kegiatan PPKS of every student",
    (role) => {
      expect(rowLimitForTab(account([role]), "activities", "ppks")).toEqual(
        EVERY_ROW,
      );
    },
  );

  it("keeps Ketua Program Studi to their program on Kegiatan PPKS when their other role opens Kegiatan karakter but not that tab", () => {
    const both = account(["head_of_program", "assessor"], 7);

    expect(rowLimitForPage(both, "activities")).toEqual(EVERY_ROW);
    expect(rowLimitForTab(both, "activities", "ppks")).toEqual(
      onlyPrograms([7]),
    );
  });

  it("gives no row on a tab to a role that does not open it", () => {
    expect(rowLimitForTab(account(["assessor"]), "activities", "ppks")).toEqual(
      NO_ROW,
    );
    expect(
      rowLimitForTab(account(["upk_staff"]), "activities", "tidak-ada"),
    ).toEqual(NO_ROW);
  });

  it("gives an account the rows of every role that opens the tab", () => {
    const both = account(["head_of_program", "upk_staff"], 7);

    expect(rowLimitForTab(both, "activities", "ppks")).toEqual(EVERY_ROW);
  });
});

describe("the permission list", () => {
  const pageIds: string[] = PAGES.map((page) => page.id);

  it.each(ROLE_IDS)("gives %s only pages that exist", (role) => {
    for (const page of ROLES[role].pages) {
      expect(pageIds).toContain(page);
    }
  });

  /**
   * The pages a role opens while none of their tabs is for that role.
   * Mahasiswa sees their own activities on Kegiatan karakter itself,
   * and their own counselling on Konseling itself, without a tab.
   */
  const NO_TAB_YET: Partial<Record<RoleId, string[]>> = {
    student: ["activities", "counselling"],
  };

  it.each(ROLE_IDS)(
    "gives %s at least one tab on each tabbed page it opens, but for a page whose tab for it is not built yet",
    (role) => {
      for (const page of pagesFor([role])) {
        if (!("tabs" in page)) continue;
        const tabs = tabsFor([role], page.id);
        if (NO_TAB_YET[role]?.includes(page.id)) {
          expect(tabs).toEqual([]);
          continue;
        }
        expect(tabs.length).toBeGreaterThan(0);
      }
    },
  );

  it.each(ROLE_IDS)("gives %s tabs only on pages it opens", (role) => {
    const opened = pagesFor([role]).map((page) => page.id);
    for (const page of PAGES) {
      if (opened.includes(page.id)) continue;
      expect(tabsFor([role], page.id)).toEqual([]);
    }
  });
});

describe("BAM - Kabid Sisfo", () => {
  const sisfo = ROLES.bam_kabid_sisfo;

  it("is a BAM role of its own, given like any other", () => {
    expect(isBamRole("bam_kabid_sisfo")).toBe(true);
    expect(sisfo.title).toBe("BAM - Kabid Sisfo");
  });

  it("may do everything BAM - BPHK may do", () => {
    for (const action of ROLES.bam_bphk.actions) {
      expect(may(["bam_kabid_sisfo"], action)).toBe(true);
    }
  });

  it("opens the same pages and tabs as BAM - BPHK, and sees every row", () => {
    expect(sisfo.pages).toEqual(ROLES.bam_bphk.pages);
    expect(sisfo.tabs).toEqual({
      dorm: [...(ROLES.bam_bphk.tabs?.dorm ?? []), "damage"],
    });
    expect(sisfo.rows).toBe("all");
  });
});

describe("BAM - Kordum", () => {
  const kordum = ROLES.bam_kordum;

  it("is a BAM role of its own, given like any other", () => {
    expect(isBamRole("bam_kordum")).toBe(true);
    expect(kordum.title).toBe("BAM - Kordum");
  });

  it("may do what every other BAM role may do with the dorm activities", () => {
    const others = BAM_ACTIVITY_ROLES.filter((role) => role !== "bam_kordum");
    const shared = ACTIONS.filter((action) =>
      others.every((role) => ROLES[role].actions.includes(action)),
    );
    expect(shared).toEqual(
      expect.arrayContaining(["view_dorm_activities", "view_floor_commanders"]),
    );
    for (const action of shared) {
      expect(may(["bam_kordum"], action)).toBe(true);
    }
  });

  it("may not add, change or remove dorm activities", () => {
    for (const action of [
      "edit_dorm_activities",
      "manage_dorm_activities",
      "erase_dorm_activities",
    ] as const) {
      expect(may(["bam_kordum"], action)).toBe(false);
    }
  });

  it("opens Dashboard asrama and Kegiatan asrama only, and sees every row", () => {
    expect(kordum.pages).toEqual(["dorm"]);
    expect(kordum.tabs).toEqual({ dorm: ["overview", "activities"] });
    expect(kordum.rows).toBe("all");
  });
});

describe("the four BAM - Kerohanian roles", () => {
  it("are named by the group of religions each is for", () => {
    const titles = KEROHANIAN_ROLES.map((role) => ROLES[role].title);

    expect(titles).toEqual([
      "BAM - Kerohanian Islam",
      "BAM - Kerohanian Kristen Protestan",
      "BAM - Kerohanian Kristen Katolik",
      "BAM - Kerohanian Hindu-Buddha",
    ]);
  });

  it.each(KEROHANIAN_ROLES)(
    "gives %s the pages, tabs and rows BAM - Kerohanian had",
    (role) => {
      expect(isBamRole(role)).toBe(true);
      expect(ROLES[role].pages).toEqual(["dorm"]);
      expect(ROLES[role].tabs).toEqual({
        dorm: ["overview", "activities", "violations"],
      });
      expect(ROLES[role].rows).toBe("all");
      expect(may([role], "count_dorm_attendance")).toBe(true);
      expect(may([role], "record_dorm_violations")).toBe(true);
      expect(may([role], "edit_dorm_activities")).toBe(false);
      expect(may([role], "fill_any_floor")).toBe(false);
    },
  );
});

describe("worshipReachOf", () => {
  it.each([
    ["bam_spiritual", ["islam"]],
    ["bam_spiritual_protestant", ["protestant"]],
    ["bam_spiritual_catholic", ["catholic"]],
    ["bam_spiritual_hindu_buddhist", ["hindu", "buddhist", "confucian"]],
  ] satisfies [RoleId, Religion[]][])(
    "keeps %s to its own religions, also for one who is a resident",
    (role, religions) => {
      expect(worshipReachOf([role])).toEqual(religions);
      expect(worshipReachOf(["student", role])).toEqual(religions);
    },
  );

  it("puts every religion in one group and no more", () => {
    const all = KEROHANIAN_ROLES.flatMap((role) => worshipReachOf([role]));

    expect(all).toEqual([...RELIGIONS]);
  });

  it("gives someone in two groups the religions of both", () => {
    const both: RoleId[] = ["bam_spiritual_catholic", "bam_spiritual"];

    expect(worshipReachOf(both)).toEqual(["islam", "catholic"]);
  });

  it.each(["dorm_manager", "bam_kabid_sisfo"] satisfies RoleId[])(
    "gives %s every religion, also beside a group",
    (role) => {
      expect(worshipReachOf([role])).toBe("every_religion");
      expect(worshipReachOf(["bam_spiritual", role])).toBe("every_religion");
    },
  );

  it.each([
    "bam_bphk",
    "bam_kordum",
    "student",
    "head_of_unit",
  ] satisfies RoleId[])("gives %s none", (role) => {
    expect(worshipReachOf([role])).toEqual([]);
  });
});

describe("report_all_floors", () => {
  it.each(["dorm_manager", "bam_kabid_sisfo", "bam_kordum"] satisfies RoleId[])(
    "lets %s make Laporan akumulasi",
    (role) => {
      expect(may([role], "report_all_floors")).toBe(true);
    },
  );

  it.each([
    "bam_bphk",
    "bam_compliance",
    "bam_spiritual",
    "head_of_unit",
    "student",
  ] satisfies RoleId[])("refuses it to %s", (role) => {
    expect(may([role], "report_all_floors")).toBe(false);
  });
});

describe("dormReachForAction", () => {
  const dormActions = [
    "change_floor_commanders",
    "fill_any_floor",
    "see_floor_reasons",
    "report_all_floors",
  ] as const;

  it.each(dormActions)(
    "keeps BAM - Kordum to the dorm they live in for %s",
    (action) => {
      expect(dormReachForAction(["bam_kordum"], action)).toBe("own_dorm");
      expect(dormReachForAction(["student", "bam_kordum"], action)).toBe(
        "own_dorm",
      );
    },
  );

  it.each([
    ["bam_kabid_sisfo", "change_floor_commanders"],
    ["dorm_manager", "change_floor_commanders"],
    ["bam_kabid_sisfo", "fill_any_floor"],
    ["dorm_manager", "fill_any_floor"],
    ["bam_bphk", "fill_any_floor"],
  ] satisfies [RoleId, Action][])(
    "lets %s %s in every dorm",
    (role, action) => {
      expect(dormReachForAction([role], action)).toBe("every_dorm");
    },
  );

  it.each(["bam_kabid_sisfo", "dorm_manager"] satisfies RoleId[])(
    "lets someone who is both Kordum and %s change and fill in every dorm",
    (role) => {
      for (const action of dormActions) {
        expect(dormReachForAction(["bam_kordum", role], action)).toBe(
          "every_dorm",
        );
      }
    },
  );

  it("lets someone who is both Kordum and BPHK fill in every dorm, but change commander rooms only in their own", () => {
    const both: RoleId[] = ["bam_bphk", "bam_kordum"];
    expect(dormReachForAction(both, "fill_any_floor")).toBe("every_dorm");
    expect(dormReachForAction(both, "change_floor_commanders")).toBe(
      "own_dorm",
    );
  });

  it("lets BAM - Kesehatan see Haid and Mandi wajib in every dorm", () => {
    expect(dormReachForAction(["bam_health"], "see_floor_reasons")).toBe(
      "every_dorm",
    );
  });

  it.each(["bam_health", "student", "head_of_unit"] satisfies RoleId[])(
    "gives %s no dorm to change or fill",
    (role) => {
      for (const action of [
        "change_floor_commanders",
        "fill_any_floor",
      ] as const) {
        expect(dormReachForAction([role], action)).toBe("none");
      }
    },
  );

  it.each(ROLE_IDS)(
    "limits %s to its own dorm only in actions it may do",
    (role) => {
      for (const action of ROLES[role].ownDormActions ?? []) {
        expect(ROLES[role].actions).toContain(action);
      }
    },
  );
});

describe("turning floor attendance on in MEDALI", () => {
  const switchers: RoleId[] = ["dorm_manager", "bam_kabid_sisfo"];

  it("is for Pengelola Asrama and BAM - Kabid Sisfo only", () => {
    for (const role of Object.keys(ROLES) as RoleId[]) {
      expect(may([role], "open_floor_attendance")).toBe(
        switchers.includes(role),
      );
    }
  });
});

describe("who manages the daily officers of Kerohanian", () => {
  it("is each Kerohanian for its own group, and Kabid Sisfo and Pengelola Asrama for all", () => {
    expect(officerGroupsOf(["bam_spiritual"])).toEqual(["islam"]);
    expect(officerGroupsOf(["bam_kabid_sisfo"])).toHaveLength(4);
    expect(officerGroupsOf(["dorm_manager"])).toHaveLength(4);
  });

  it("is no other role", () => {
    expect(officerGroupsOf(["student", "bam_kordum", "bam_bphk"])).toEqual([]);
  });
});
