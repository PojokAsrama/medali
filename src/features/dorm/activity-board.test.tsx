import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { may } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import { type ActivitiesParams, viewsFor } from "./activities-address";
import type { ActivitiesView } from "./activities-view";
import type { ResidentGroup } from "./activity-audience";
import { ActivityBoard, eraseOf, type FormParts } from "./activity-board";
import { ActivityDetail } from "./activity-detail";
import { weekOf } from "./activity-week";
import { TEST_ONE_OFF, TEST_ROW } from "./test-activities";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./activity-actions", () => ({
  saveActivityAction: vi.fn(),
  markDayOffAction: vi.fn(),
  removeActivityAction: vi.fn(),
  restoreActivityAction: vi.fn(),
}));
vi.mock("./schedule-file-actions", () => ({
  previewScheduleFileAction: vi.fn(),
  saveScheduleFileAction: vi.fn(),
}));
vi.mock("./count-actions", () => ({ saveCountAction: vi.fn() }));
vi.mock("./commander-actions", () => ({ chooseCommanderRoomAction: vi.fn() }));

const NOW = { day: "2026-10-14", time: "18:00" };
/** 68 residents: 45 women, and 7 Muslim residents of Dana Rakca and Cipta Bakti. */
const GROUPS: ResidentGroup[] = [
  {
    dorm: "wismantara_putra",
    religion: "islam",
    studyProgramId: 1,
    residents: 3,
  },
  {
    dorm: "wismantara_putri",
    religion: "islam",
    studyProgramId: 1,
    residents: 5,
  },
  { dorm: "cipta_bakti", religion: "islam", studyProgramId: 1, residents: 4 },
  {
    dorm: "cipta_bakti",
    religion: "protestant",
    studyProgramId: 2,
    residents: 36,
  },
  { dorm: "dana_rakca", religion: "islam", studyProgramId: 2, residents: 3 },
  { dorm: "dana_rakca", religion: null, studyProgramId: 2, residents: 17 },
];

function params(view: ActivitiesParams["view"]): ActivitiesParams {
  return { view, day: NOW.day, page: 1, counted: null, floor: null };
}

const FORM: FormParts = {
  newActivityId: "00000000-0000-4000-8000-00000000f001",
  mayManage: true,
  programs: [],
  types: [],
  countedDays: null,
};

/** The form parts of an account with this role, as the page gives them. */
function formOf(role: RoleId): FormParts {
  return { ...FORM, mayManage: may([role], "manage_dorm_activities") };
}

function board(
  view: ActivitiesView,
  form: FormParts | null = null,
  mayViewCommanders = false,
): string {
  return renderToStaticMarkup(
    <ActivityBoard
      params={params(view.view)}
      views={viewsFor(mayViewCommanders)}
      view={view}
      now={NOW}
      form={form}
      ownStudentId={null}
    />,
  );
}

const DAILY = {
  view: "harian",
  day: NOW.day,
  activities: [TEST_ROW, { ...TEST_ONE_OFF, audience: "women" }],
  groups: GROUPS,
  count: null,
  countable: [],
  attendance: null,
} satisfies ActivitiesView;

describe("Jadwal harian", () => {
  it("shows the day, the steps around it, and each activity with its time, kind, penanggung jawab, peserta and state", () => {
    const shown = board(DAILY);

    expect(shown).toContain("Rabu, 14 Okt 2026");
    expect(shown).toContain('aria-label="Hari sebelumnya"');
    expect(shown).toContain('href="/asrama/kegiatan?tgl=2026-10-13"');
    expect(shown).toContain('href="/asrama/kegiatan?tgl=2026-10-15"');
    expect(shown).toContain("05:30–06:15");
    expect(shown).toContain("Rutin</span>");
    expect(shown).toContain("Non rutin</span>");
    expect(shown).toContain("Apel</span>");
    expect(shown).toContain("Setiap hari · Lapangan uji");
    expect(shown).toContain("Pelatih</span>");
    expect(shown).toContain("Semua penghuni (68)");
    expect(shown).toContain("Penghuni putri (45)");
    expect(shown).toContain("Selesai</span>");
    expect(shown).toContain("Hari ini, belum dimulai</span>");
  });

  it("lists the day under Pagi, Siang, and Sore dan malam, and only a part that has an activity", () => {
    const shown = board(DAILY);

    expect(shown).toMatch(/Pagi<\/span>.*05:30–06:15.*Sore dan malam<\/span>/);
    expect(shown).not.toContain("Siang</span>");
  });

  it("names today what goes on and what comes next, and neither on another day", () => {
    const running = { ...TEST_ROW, startTime: "17:30", endTime: "18:30" };
    const activities = [running, TEST_ONE_OFF];
    const today = board({ ...DAILY, activities });
    const tomorrow = board({ ...DAILY, day: "2026-10-15", activities });

    expect(today).toMatch(
      /Sedang berlangsung<\/h3>.*17:30–18:30.*Berikutnya<\/h3>/,
    );
    expect(tomorrow).not.toMatch(/Sedang berlangsung|Berikutnya/);
  });

  it("dims an activity that is over, and marks the one going on", () => {
    const running = { ...TEST_ROW, startTime: "17:30", endTime: "18:30" };
    const over = board({ ...DAILY, activities: [TEST_ROW] });
    const now = board({ ...DAILY, activities: [running] });

    expect(over).toMatch(/<tr class="[^"]*over/);
    expect(now).toMatch(/<tr class="[^"]*running/);
    expect(now).toContain("Berlangsung</span>");
  });

  it("labels an activity with Presensi oleh komandan lantai, and no other", () => {
    const commanders = { ...TEST_ONE_OFF, byFloorCommanders: true };
    const shown = board({ ...DAILY, activities: [TEST_ROW, commanders] });

    expect(shown.match(/Presensi komandan lantai<\/span>/g)).toHaveLength(1);
    expect(board(DAILY)).not.toContain("Presensi komandan lantai");
  });

  it("labels a worship activity filled by floor Presensi Kerohanian", () => {
    const worship = {
      ...TEST_ONE_OFF,
      category: "worship" as const,
      byFloorCommanders: true,
    };
    const shown = board({ ...DAILY, activities: [TEST_ROW, worship] });

    expect(shown.match(/Presensi Kerohanian<\/span>/g)).toHaveLength(1);
    expect(shown).not.toContain("Presensi komandan lantai");
  });

  it("counts the Peserta of an activity the floor commanders fill as the residents of Dana Rakca and Cipta Bakti of its religions", () => {
    const commanders = {
      ...TEST_ONE_OFF,
      religions: ["islam" as const],
      byFloorCommanders: true,
    };
    const shown = board({ ...DAILY, activities: [commanders] });

    expect(shown).toContain("Asrama Dana Rakca dan Cipta Bakti · Islam (7)");
    expect(shown).not.toContain("Semua penghuni");
  });

  it("counts the Peserta of an activity for some religions or study programs as those residents, and names them briefly", () => {
    const protestant = { ...TEST_ROW, religions: ["protestant" as const] };
    const ofProgram = {
      ...TEST_ONE_OFF,
      studyProgramIds: [2],
      studyProgramNames: ["D3 Pajak"],
    };
    const shown = board({ ...DAILY, activities: [protestant, ofProgram] });

    expect(shown).toContain("Semua penghuni · Kristen Protestan (36)");
    expect(shown).toContain("Semua penghuni · D3 Pajak (56)");
  });

  it("offers Rincian on each activity, its details still closed", () => {
    const shown = board(DAILY);

    expect(shown.match(/>Rincian<\/button>/g)).toHaveLength(2);
    expect(shown).not.toContain("Penanggung jawab</dt>");
  });

  it("says so when the day has no activity", () => {
    const shown = board({ ...DAILY, activities: [] });

    expect(shown).toContain("Tidak ada kegiatan pada tanggal ini.");
    expect(shown).not.toContain("<table");
  });

  it("marks the list that is open in the switch", () => {
    const shown = board(DAILY);

    expect(shown).toContain(
      'aria-current="true" href="/asrama/kegiatan">Jadwal harian</a>',
    );
    expect(shown).toContain(
      'href="/asrama/kegiatan?lihat=rutin">Kegiatan rutin</a>',
    );
    // The list, and the look of it that is open.
    expect(shown.match(/aria-current="true"[^>]*>[^<]*/g)).toHaveLength(2);
    expect(shown).toMatch(/aria-current="true"[^>]*>Harian</);
  });
});

describe("Hadir and Kehadiran in Jadwal harian", () => {
  const announced = {
    announcedAt: new Date("2026-10-14T00:00:00Z"),
    announcedBy: "Rizky Pratama",
    present: 62,
    absent: 6,
    marked: [],
  };

  it("are not shown to an account that may not see the attendance", () => {
    const shown = board(DAILY);

    expect(shown).not.toContain("<th>Hadir</th>");
    expect(shown).not.toContain("<th>Kehadiran</th>");
  });

  it("show the numbers of an announced activity, and Belum diumumkan for one that is over without an announcement", () => {
    const withNumbers = board({
      ...DAILY,
      attendance: { [TEST_ROW.id]: announced },
    });
    const without = board({ ...DAILY, attendance: {} });

    expect(withNumbers).toContain("<th>Hadir</th><th>Kehadiran</th>");
    expect(withNumbers).toContain('data-title="Hadir">62</td>');
    expect(withNumbers).toContain('data-title="Kehadiran"><b>91%</b></td>');
    expect(without).toContain("Belum diumumkan</span>");
  });

  it("show a dash for an activity that is not over and not announced", () => {
    const shown = board({
      ...DAILY,
      activities: [TEST_ONE_OFF],
      attendance: {},
    });

    expect(shown).toContain('data-title="Kehadiran">-</td>');
    expect(shown).not.toContain("Belum diumumkan");
  });
});

describe("Kegiatan rutin", () => {
  it("shows each repeating activity with its Pola, Waktu, Berlaku and Hari tanpa kegiatan", () => {
    const weekly = {
      ...TEST_ROW,
      pattern: "weekly" as const,
      weekdays: [3, 6],
      endsOn: "2026-12-31",
      daysOff: ["2026-10-21"],
    };
    const shown = board({
      view: "rutin",
      uploads: null,
      routines: [TEST_ROW, weekly],
    });

    expect(shown).toContain("Harian</span>");
    expect(shown).toContain("Setiap hari");
    expect(shown).toContain("Mingguan</span>");
    expect(shown).toContain("Setiap Rabu, Sabtu");
    expect(shown).toContain("1 Agu 2026 – seterusnya");
    expect(shown).toContain("1 Agu 2026 – 31 Des 2026");
    expect(shown).toContain("21 Okt 2026");
  });

  it("says so when there is none", () => {
    expect(board({ view: "rutin", uploads: null, routines: [] })).toContain(
      "Belum ada kegiatan rutin.",
    );
  });
});

describe("Kegiatan non rutin", () => {
  const list = { activities: [TEST_ONE_OFF], matching: 30, page: 2 };

  it("shows each one-off activity with its Tanggal and Status, and the page shown", () => {
    const shown = board({ view: "nonrutin", list });

    expect(shown).toContain("14 Okt 2026");
    expect(shown).toContain("Hari ini, belum dimulai</span>");
    expect(shown).toContain("26–30 dari 30 kegiatan");
    expect(shown).toContain('href="/asrama/kegiatan?lihat=nonrutin"');
  });

  it("says so when there is none", () => {
    const none = { activities: [], matching: 0, page: 1 };

    expect(board({ view: "nonrutin", list: none })).toContain(
      "Belum ada kegiatan non rutin.",
    );
  });
});

describe("the board for an account that only reads", () => {
  it.each([
    DAILY,
    { view: "rutin", uploads: null, routines: [TEST_ROW] },
    {
      view: "nonrutin",
      list: { activities: [TEST_ONE_OFF], matching: 1, page: 1 },
    },
  ] satisfies ActivitiesView[])(
    "offers no way to add, change or remove an activity in $view",
    (view) => {
      const shown = board(view);

      expect(shown).not.toContain("Tambah kegiatan");
      expect(shown).not.toContain("Ubah");
      expect(shown).not.toContain("Tiada kegiatan");
      expect(shown).not.toContain("Hapus");
      expect(shown).not.toContain("<form");
    },
  );
});

describe.each(["bam_bphk", "bam_kabid_sisfo"] as const)(
  "the board for %s",
  (role) => {
    it("offers both ways to add an activity, Ubah on each one, and Tiada kegiatan on each repeating one, as for Pengelola Asrama", () => {
      const shown = board(DAILY, formOf(role));

      expect(shown).toContain("Tambah kegiatan rutin</button>");
      expect(shown).toContain("Tambah kegiatan non rutin</button>");
      expect(shown.match(/>Ubah<\/button>/g)).toHaveLength(2);
      expect(shown.match(/>Tiada kegiatan<\/button>/g)).toHaveLength(1);
      expect(shown).toBe(board(DAILY, formOf("dorm_manager")));
    });
  },
);

describe("the board for an account that may add and change, but not remove", () => {
  it("offers Ubah on each activity, but no Tiada kegiatan", () => {
    const shown = board(DAILY, { ...FORM, mayManage: false });

    expect(shown.match(/>Ubah<\/button>/g)).toHaveLength(2);
    expect(shown).not.toContain("Tiada kegiatan");
  });
});

describe("the board for Pengelola Asrama", () => {
  it("offers both ways to add an activity, the form still closed", () => {
    const shown = board(DAILY, FORM);

    expect(shown).toContain("Tambah kegiatan rutin</button>");
    expect(shown).toContain("Tambah kegiatan non rutin</button>");
    expect(shown).not.toContain("<form");
  });

  it("offers Ubah on each activity that can still be changed", () => {
    const routines: ActivitiesView = {
      view: "rutin",
      uploads: null,
      routines: [TEST_ROW],
    };

    expect(board(DAILY, FORM).match(/>Ubah<\/button>/g)).toHaveLength(2);
    expect(board(routines, FORM).match(/>Ubah<\/button>/g)).toHaveLength(1);
  });

  it("offers Tiada kegiatan on each repeating activity of the day, and on no one-off one", () => {
    const shown = board(DAILY, FORM);

    expect(shown.match(/>Tiada kegiatan<\/button>/g)).toHaveLength(1);
  });

  it("offers Tiada kegiatan in Jadwal harian only", () => {
    const routines: ActivitiesView = {
      view: "rutin",
      uploads: null,
      routines: [TEST_ROW],
    };

    expect(board(routines, FORM)).not.toContain("Tiada kegiatan");
  });

  it("offers no Ubah on a one-off activity of a day gone by, nor on an earlier version", () => {
    const past = { ...TEST_ONE_OFF, startsOn: "2026-10-01" };
    const list = { activities: [past], matching: 1, page: 1 };
    const earlier = { ...TEST_ROW, shownUntil: "2026-10-13" };

    expect(board({ view: "nonrutin", list }, FORM)).not.toContain("Ubah");
    expect(board({ ...DAILY, activities: [earlier] }, FORM)).not.toContain(
      "Ubah",
    );
  });
});

describe("Komandan lantai", () => {
  const floors = [2, 3, 4, 5, 6, 7, 8].flatMap((floor) =>
    (["dana_rakca", "cipta_bakti"] as const).map((dorm) => ({
      floor: { dorm, floor },
      room: floor === 5 ? null : `${floor}13`,
      rooms: floor === 5 ? [] : [`${floor}13`],
    })),
  );
  const COMMANDERS = {
    view: "komandan",
    day: NOW.day,
    floors,
    changeable: [],
    switches: null,
    guard: null,
  } satisfies ActivitiesView;
  const ALL_CHANGEABLE = {
    ...COMMANDERS,
    changeable: ["dana_rakca", "cipta_bakti"],
    switches: null,
    guard: null,
  } satisfies ActivitiesView;

  it("shows the day with its steps, and per dorm each floor's commander room, a dash for a floor with no residents", () => {
    const html = board(COMMANDERS, null, true);

    expect(html).toContain("Komandan lantai");
    expect(html).toContain('aria-label="Hari sebelumnya"');
    expect(html).toContain('aria-label="Hari berikutnya"');
    expect(html.indexOf("Cipta Bakti")).toBeLessThan(
      html.indexOf("Dana Rakca"),
    );
    expect(html).toContain("Lantai 2 · Kamar 213");
    expect(html).toContain("Lantai 5 · –");
    expect(html.match(/Lantai [2-8] ·/g)).toHaveLength(14);
  });

  it("offers Ganti on each floor with residents to an account that may change them, from today on", () => {
    const html = board(ALL_CHANGEABLE, null, true);

    expect(html.match(/>Ganti</g)).toHaveLength(12);
    expect(html).toContain('aria-label="Ganti kamar komandan lantai 2"');
    expect(board(COMMANDERS, null, true)).not.toContain(">Ganti<");
    const past = { ...ALL_CHANGEABLE, day: "2026-10-13" };
    expect(board(past, null, true)).not.toContain(">Ganti<");
  });

  it("offers Ganti only on the floors of the dorm BAM - Kordum lives in, and shows the other dorm without it", () => {
    const html = board(
      { ...COMMANDERS, changeable: ["dana_rakca"] },
      null,
      true,
    );
    const cipta = html.indexOf("Cipta Bakti");
    const dana = html.indexOf("Dana Rakca");

    expect(cipta).toBeLessThan(dana);
    expect(html.slice(cipta, dana)).not.toContain(">Ganti<");
    expect(html.slice(cipta, dana).match(/Lantai [2-8] ·/g)).toHaveLength(7);
    expect(html.slice(dana).match(/>Ganti</g)).toHaveLength(6);
  });

  it("is offered in the switch only to an account that may see the commander rooms", () => {
    expect(board(DAILY, null, true)).toContain("lihat=komandan");
    expect(board(DAILY)).not.toContain("lihat=komandan");
  });
});

describe("Hapus beserta riwayat in Rincian of Jadwal harian", () => {
  /** A one-off of a day gone by, removed with "Hapus kegiatan" since. */
  const PAST = {
    ...TEST_ONE_OFF,
    startsOn: "2026-10-01",
    endsOn: "2026-10-01",
    removedFrom: "2026-10-05",
  };

  /** Rincian of the row, with the form parts the page gives the role. */
  function rincianOf(role: RoleId): string {
    const countedDays = may([role], "erase_dorm_activities")
      ? { [PAST.id]: 2 }
      : null;
    const erase = eraseOf({ ...formOf(role), countedDays }, vi.fn());
    return renderToStaticMarkup(
      <ActivityDetail
        activity={PAST}
        participants={0}
        attendance={null}
        erase={erase?.(PAST)}
      />,
    );
  }

  it("is offered to BAM - Kabid Sisfo for a one-off of a day gone by, one removed since among them", () => {
    expect(rincianOf("bam_kabid_sisfo")).toContain(
      "Hapus beserta riwayat</button>",
    );
  });

  it.each<RoleId>(["bam_bphk", "dorm_manager", "bam_compliance"])(
    "is not offered to %s",
    (role) => {
      expect(rincianOf(role)).not.toContain("Hapus beserta riwayat");
    },
  );

  it("is not offered to an account that may not change the activities", () => {
    expect(eraseOf(null, vi.fn())).toBeNull();
  });
});

describe("Mingguan", () => {
  function weekly(day: string, from?: string): string {
    const week = weekOf([TEST_ROW, TEST_ONE_OFF], day);
    return renderToStaticMarkup(
      <ActivityBoard
        params={{ ...params("mingguan"), day, ...(from ? { from } : {}) }}
        views={viewsFor(false)}
        view={{ view: "mingguan", day, week }}
        now={NOW}
        form={FORM}
        ownStudentId={null}
      />,
    );
  }

  it("shows the seven days, today marked, each activity with its first hour, its name and its Kategori", () => {
    const shown = weekly(NOW.day);

    expect(shown).toContain("12 Okt 2026 sampai 18 Okt 2026");
    expect(shown.match(/Apel pagi uji/g)).toHaveLength(7);
    expect(shown.match(/aria-current="date"/g)).toHaveLength(1);
    expect(shown).toMatch(/aria-current="date".*Rabu 14.*Hari ini.*19:00/);
    expect(shown).toContain("(Kesenian dan budaya)");
  });

  it("opens a day of it in Harian, and steps a week while Harian keeps the day it came from", () => {
    const shown = weekly(NOW.day);

    expect(shown).toContain('href="/asrama/kegiatan?tgl=2026-10-16"');
    expect(shown).toContain(
      'href="/asrama/kegiatan?lihat=mingguan&amp;tgl=2026-10-21&amp;dari=2026-10-14"',
    );
    const later = weekly("2026-10-20", "2026-10-13");
    expect(later).toMatch(/href="\/asrama\/kegiatan\?tgl=2026-10-13">Harian</);
    expect(later).not.toContain('aria-current="date"');
  });

  it("says which day has no activity", () => {
    const week = weekOf([], NOW.day);
    const shown = board({ view: "mingguan", day: NOW.day, week });

    expect(shown.match(/Tidak ada kegiatan\./g)).toHaveLength(7);
  });

  it("is a look of Jadwal harian, beside Harian, and not one more list", () => {
    const shown = board(DAILY);

    expect(shown).toMatch(/aria-label="Tampilan jadwal".*Mingguan<\/a>/);
    expect(shown.match(/>Mingguan<\/a>/g)).toHaveLength(1);
  });
});

describe("Unggah jadwal in Kegiatan rutin", () => {
  const upload = {
    id: "00000000-0000-4000-8000-00000000c001",
    fileName: "jadwal-uji.csv",
    enteredBy: "Pengelola Uji",
    // 10:00 on campus.
    enteredAt: new Date("2026-10-14T03:00:00Z"),
    added: 12,
    changed: 3,
  };

  it("offers the upload and lists the files saved, with who, when and how many", () => {
    const uploads = { rows: [upload], matching: 26, page: 1 };
    const shown = board({ view: "rutin", routines: [TEST_ROW], uploads }, FORM);

    expect(shown).toContain(">Unggah jadwal</button>");
    expect(shown).toMatch(
      /Riwayat unggahan jadwal.*14 Okt 2026 10:00.*Pengelola Uji.*jadwal-uji\.csv.*12<\/td>.*3<\/td>/,
    );
    expect(shown).toContain('href="/asrama/kegiatan?lihat=rutin&amp;hal=2"');
  });

  it("says so when no file was saved, and shows neither to an account that may not upload", () => {
    const none = { rows: [], matching: 0, page: 1 };
    const view = { view: "rutin", routines: [TEST_ROW] } as const;

    expect(board({ ...view, routines: [TEST_ROW], uploads: none })).toContain(
      "Belum ada berkas jadwal yang diunggah.",
    );
    expect(board({ ...view, routines: [TEST_ROW], uploads: null })).not.toMatch(
      /Unggah jadwal|Riwayat unggahan jadwal/,
    );
  });
});
