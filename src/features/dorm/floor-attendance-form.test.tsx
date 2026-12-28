import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FloorAttendancePanel } from "./floor-attendance-form";
import type { FloorPanelView } from "./floor-attendance-view";
import type { FloorChoices } from "./floor-choices";
import { TEST_ONE_OFF } from "./test-activities";

vi.mock("./floor-attendance-actions", () => ({
  saveFloorAttendanceAction: vi.fn(),
  saveAnyFloorAttendanceAction: vi.fn(),
  saveWorshipAttendanceAction: vi.fn(),
}));

const ACTIVITY = {
  ...TEST_ONE_OFF,
  name: "Sholat Dhuhur uji",
  startTime: "12:00",
  endTime: "12:30",
  byFloorCommanders: true,
};
const FLOOR = { dorm: "dana_rakca", floor: 3 } as const;
const ANI = {
  id: "00000000-0000-4000-8000-0000000fb001",
  name: "Ani Uji",
  nim: "9990040001",
  dorm: "dana_rakca",
  room: "301",
} as const;
const BUDI = {
  ...ANI,
  id: "00000000-0000-4000-8000-0000000fb002",
  name: "Budi Uji",
  nim: "9990040002",
  room: "334",
};
const CICI = {
  ...ANI,
  id: "00000000-0000-4000-8000-0000000fb003",
  name: "Cici Uji",
  nim: "9990040003",
};

function panel(view: FloorPanelView): string {
  return renderToStaticMarkup(<FloorAttendancePanel view={view} />);
}

describe("Presensi lantai", () => {
  it("says before the activity starts that it opens then, with nothing to tick", () => {
    const shown = panel({
      kind: "not_started",
      activity: ACTIVITY,
      floor: FLOOR,
    });

    expect(shown).toContain("Presensi lantai (3)</h2>");
    expect(shown).toContain("Sholat Dhuhur uji");
    expect(shown).toContain("Presensi lantai dibuka setelah kegiatan dimulai.");
    expect(shown).not.toContain('type="checkbox"');
    expect(shown).not.toContain("Simpan");
  });

  it("lists each resident of the floor with name, NIM and the choice Hadir, Telat or Tidak hadir, as kept, and Simpan", () => {
    const shown = panel({
      kind: "open",
      activity: ACTIVITY,
      floor: FLOOR,
      day: ACTIVITY.startsOn,
      residents: [ANI, BUDI],
      choices: { [BUDI.id]: "present" },
      seesReasons: true,
      ghuslUsedUp: [],
      kept: {
        version: 2,
        savedAt: new Date("2026-11-26T05:10:00Z"),
        savedBy: "Komandan Uji",
      },
    });

    expect(shown).toContain("Ani Uji");
    expect(shown).toContain(">9990040001<");
    expect(shown).not.toContain("· Kamar");
    expect(shown.match(/<select/g)).toHaveLength(2);
    expect(shown).toContain('aria-label="Kehadiran Ani Uji"');
    for (const words of [">Hadir<", ">Telat<", ">Tidak hadir<"]) {
      expect(shown).toContain(words);
    }
    expect(shown).not.toContain(">Haid<");
    expect(shown).not.toContain(">Mandi wajib<");
    expect(shown).toContain(`name="present" value="${BUDI.id}"`);
    expect(shown).not.toContain(`value="${ANI.id}"`);
    expect(shown).toContain('name="version" value="2"');
    expect(shown).toContain("oleh Komandan Uji");
    expect(shown).toContain(">Simpan</button>");
    expect(shown).not.toContain("Umumkan");
  });

  it("sends the day the activity is held, not the day a repeating one starts", () => {
    const shown = panel({
      kind: "open",
      activity: { ...ACTIVITY, pattern: "daily", startsOn: "2026-08-01" },
      floor: FLOOR,
      day: "2026-10-14",
      residents: [ANI],
      choices: {},
      seesReasons: true,
      ghuslUsedUp: [],
      kept: null,
    });

    expect(shown).toContain('name="day" value="2026-10-14"');
    expect(shown).not.toContain("2026-08-01");
  });

  it("shows one box per room in room-number order, with the room's count and the floor's total", () => {
    const shown = panel({
      kind: "open",
      activity: ACTIVITY,
      floor: FLOOR,
      day: ACTIVITY.startsOn,
      residents: [BUDI, ANI, CICI],
      choices: { [ANI.id]: "present", [BUDI.id]: "late" },
      seesReasons: true,
      ghuslUsedUp: [],
      kept: null,
    });

    expect(shown).toContain("Total lantai: 2 dari 3 hadir");
    expect(shown).toContain(`name="late" value="${BUDI.id}"`);
    const room301 = shown.indexOf(">Kamar 301<");
    const room334 = shown.indexOf(">Kamar 334<");
    expect(room301).toBeGreaterThan(-1);
    expect(room334).toBeGreaterThan(room301);
    expect(shown.indexOf("1 dari 2 hadir")).toBeGreaterThan(room301);
    expect(shown.indexOf("Cici Uji")).toBeLessThan(room334);
    expect(shown.indexOf("Budi Uji")).toBeGreaterThan(room334);
    expect(shown.indexOf("1 dari 1 hadir")).toBeGreaterThan(room334);
  });

  it("gives each room Hadir semua, or Kosongkan once nobody in the room is Tidak hadir, that does not send the form", () => {
    const shown = panel({
      kind: "open",
      activity: ACTIVITY,
      floor: FLOOR,
      day: ACTIVITY.startsOn,
      residents: [ANI, CICI, BUDI],
      choices: { [BUDI.id]: "present" },
      seesReasons: true,
      ghuslUsedUp: [],
      kept: null,
    });

    const room334 = shown.indexOf(">Kamar 334<");
    const fillAll = shown.indexOf(">Hadir semua</button>");
    const empty = shown.indexOf(">Kosongkan</button>");
    expect(fillAll).toBeGreaterThan(-1);
    expect(fillAll).toBeLessThan(room334);
    expect(empty).toBeGreaterThan(room334);
    expect(shown.match(/<button type="button"/g)).toHaveLength(3);
    // The third is the report, which waits for the floor to be saved.
    expect(shown).toMatch(
      /<button type="button"[^>]* disabled="">Belum diisi</,
    );
    expect(shown).toContain("Jumlah 3 · Hadir 1 · Kurang 2");
    expect(shown).toContain('aria-label="Hadir semua Kamar 301"');
    expect(shown).toContain('aria-label="Kosongkan Kamar 334"');
  });

  it("says when the floor has no participants", () => {
    const shown = panel({
      kind: "open",
      activity: ACTIVITY,
      floor: FLOOR,
      day: ACTIVITY.startsOn,
      residents: [],
      choices: {},
      seesReasons: true,
      ghuslUsedUp: [],
      kept: null,
    });

    expect(shown).toContain("Belum ada peserta di lantai ini.");
    expect(shown).not.toContain("Kamar");
  });

  it("starts a floor not filled yet with everybody Tidak hadir, from the first save", () => {
    const shown = panel({
      kind: "open",
      activity: ACTIVITY,
      floor: FLOOR,
      day: ACTIVITY.startsOn,
      residents: [ANI],
      choices: {},
      seesReasons: true,
      ghuslUsedUp: [],
      kept: null,
    });

    expect(shown).not.toContain(`value="${ANI.id}"`);
    expect(shown).toContain('<option value="absent" selected="">');
    expect(shown).toContain('name="version" value="0"');
    expect(shown).toContain("Belum diisi.");
  });
});

describe("Haid and Mandi wajib on Presensi lantai", () => {
  const PUTRI = {
    ...ANI,
    id: "00000000-0000-4000-8000-0000000fb004",
    name: "Dewi Uji",
    dorm: "cipta_bakti",
    room: "312",
  } as const;

  function open(
    allows: { allowsMenstruation: boolean; allowsGhusl: boolean },
    resident: typeof ANI | typeof PUTRI,
    ghuslUsedUp: string[] = [],
  ): string {
    return panel({
      kind: "open",
      activity: { ...ACTIVITY, ...allows },
      floor: { dorm: resident.dorm, floor: 3 },
      day: ACTIVITY.startsOn,
      residents: [resident],
      choices: {},
      seesReasons: true,
      ghuslUsedUp,
      kept: null,
    });
  }

  it("offers Haid to a resident of Cipta Bakti on an activity with Boleh Haid only", () => {
    const both = { allowsMenstruation: true, allowsGhusl: true };
    expect(open(both, PUTRI)).toContain(">Haid<");
    expect(open(both, PUTRI)).not.toContain(">Mandi wajib<");
    expect(
      open({ allowsMenstruation: false, allowsGhusl: true }, PUTRI),
    ).not.toContain(">Haid<");
  });

  it("offers Mandi wajib to a resident of Dana Rakca on an activity with Boleh Mandi wajib, and switches it off once used up", () => {
    const both = { allowsMenstruation: true, allowsGhusl: true };
    expect(open(both, ANI)).toContain(">Mandi wajib<");
    expect(open(both, ANI)).not.toContain(">Haid<");
    expect(open(both, ANI, [ANI.id])).not.toContain(">Mandi wajib<");
  });
});

describe("Presensi lantai for one who may not see Haid and Mandi wajib", () => {
  function shown(choices: FloorChoices): string {
    return panel({
      kind: "open",
      activity: { ...ACTIVITY, allowsMenstruation: true, allowsGhusl: true },
      floor: FLOOR,
      day: ACTIVITY.startsOn,
      residents: [ANI],
      choices,
      seesReasons: false,
      ghuslUsedUp: [],
      kept: null,
    });
  }

  it("offers neither Haid nor Mandi wajib", () => {
    const form = shown({});
    expect(form).not.toContain(">Haid<");
    expect(form).not.toContain(">Mandi wajib<");
  });

  it("shows a kept one as Izin, sent as it is, with no word of which", () => {
    const form = shown({ [ANI.id]: "excused" });
    expect(form).toContain('<option value="excused" selected="">Izin</option>');
    expect(form).toContain(`name="excused" value="${ANI.id}"`);
    expect(form).not.toContain("Mandi wajib");
  });
});
