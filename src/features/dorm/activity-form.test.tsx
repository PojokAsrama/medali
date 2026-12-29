import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ActivityForm, type FormTarget } from "./activity-form";
import { WEEKDAY_WORDS } from "./activity-words";
import { TEST_ONE_OFF, TEST_ROW } from "./test-activities";

vi.mock("./activity-actions", () => ({ saveActivityAction: vi.fn() }));

const NEW_ID = "00000000-0000-4000-8000-00000000f001";

const PROGRAMS = [
  { id: 7, name: "D3 Pajak" },
  { id: 9, name: "D4 Akuntansi Sektor Publik" },
];

const LATE_TYPE = "00000000-0000-4000-8000-00000000c0de";
const ABSENT_TYPE = "00000000-0000-4000-8000-00000000c0df";
const OFF_TYPE = "00000000-0000-4000-8000-00000000c0e0";

/** The types that are on. */
const TYPES = [
  { id: LATE_TYPE, name: "Terlambat uji", points: 1 },
  { id: ABSENT_TYPE, name: "Tidak mengikuti uji", points: 5 },
];

function form(target: FormTarget): string {
  return renderToStaticMarkup(
    <ActivityForm
      target={target}
      newActivityId={NEW_ID}
      day="2026-10-14"
      today="2026-10-14"
      onSaved={vi.fn()}
      onCancel={vi.fn()}
      removal={null}
      programs={PROGRAMS}
      types={TYPES}
    />,
  );
}

const LABELS = [
  "Nama kegiatan",
  "Kategori",
  "Lokasi",
  "Mulai",
  "Selesai",
  "Penanggung jawab",
  "Nama penanggung jawab",
  "Peserta",
  "Agama peserta",
  "Prodi peserta",
  "Wajib hadir",
  "Rincian kegiatan",
];

describe("the form of a new repeating activity", () => {
  const shown = form({ isRoutine: true, activity: null });

  it("has every field of the spec, under the key the page made", () => {
    for (const label of [
      ...LABELS,
      "Pola pengulangan",
      "Berlaku mulai",
      "Berlaku sampai (opsional)",
      "Hari tanpa kegiatan rutin ini",
    ]) {
      expect(shown).toContain(label);
    }
    expect(shown).toContain(`name="id" value="${NEW_ID}"`);
    expect(shown).not.toContain('name="version"');
    expect(shown).toContain("Kegiatan rutin baru</h2>");
    expect(shown).toContain("Simpan kegiatan</button>");
  });

  it("offers the three patterns, the eight Kategori, the three penanggung jawab and every Peserta", () => {
    for (const choice of [
      ">Harian<",
      ">Mingguan<",
      ">Bulanan<",
      ">Kesenian dan budaya<",
      ">Unit Pembangunan Karakter<",
      ">Pelatih<",
      ">Badan Asrama Mahasiswa<",
      ">Semua penghuni<",
      ">Penghuni putra<",
      ">Penghuni putri<",
      ">Asrama Dana Rakca<",
      ">Asrama Dana Rakca dan Cipta Bakti<",
    ]) {
      expect(shown).toContain(choice);
    }
  });

  it("starts on the day open, daily, from 16:00 to 17:30, required", () => {
    expect(shown).toContain('name="startsOn" value="2026-10-14"');
    expect(shown).toContain('value="2026-10-14"');
    expect(shown).toContain('value="16:00"');
    expect(shown).toContain('value="17:30"');
    expect(shown).toMatch(/name="required" checked=""/);
  });
});

describe("the form of a new one-off activity", () => {
  const shown = form({ isRoutine: false, activity: null });

  it("has Tanggal instead of the pattern fields", () => {
    for (const label of LABELS) expect(shown).toContain(label);
    expect(shown).toContain("Tanggal");
    expect(shown).toContain('name="pattern" value="once"');
    expect(shown).toContain('name="day" value="2026-10-14"');
    expect(shown).not.toContain("Pola pengulangan");
    expect(shown).not.toContain("Berlaku mulai");
    expect(shown).not.toContain("Hari tanpa kegiatan");
    expect(shown).toContain("Kegiatan non rutin baru</h2>");
  });

  it("has the box Presensi oleh komandan lantai, not ticked", () => {
    expect(shown).toContain("Presensi oleh komandan lantai");
    expect(shown).toMatch(/name="byFloorCommanders"\/>/);
    expect(shown).toContain(
      "Untuk Kategori Ibadah, presensi diisi oleh BAM - Kerohanian.",
    );
  });
});

describe("the box Presensi oleh komandan lantai", () => {
  it("is on the form of a repeating activity too, not ticked", () => {
    const shown = form({ isRoutine: true, activity: null });
    expect(shown).toContain("Presensi oleh komandan lantai");
    expect(shown).toContain('name="byFloorCommanders"/>');
  });

  it("is ticked on the form of a change of an activity that has it", () => {
    const activity = { ...TEST_ONE_OFF, byFloorCommanders: true };
    const shown = form({ isRoutine: false, activity });
    expect(shown).toMatch(/name="byFloorCommanders" checked=""/);
  });
});

describe("the boxes Boleh Haid and Boleh Mandi wajib", () => {
  it("are not on the form while Presensi oleh komandan lantai is not ticked", () => {
    const shown = form({ isRoutine: false, activity: null });
    expect(shown).not.toContain("Boleh Haid");
    expect(shown).not.toContain("Boleh Mandi wajib");
  });

  it("are on the form of an activity with Presensi oleh komandan lantai, as it keeps them", () => {
    const activity = {
      ...TEST_ONE_OFF,
      byFloorCommanders: true,
      allowsMenstruation: true,
      allowsGhusl: false,
    };
    const shown = form({ isRoutine: false, activity });

    expect(shown).toContain("Boleh Haid");
    expect(shown).toContain("Boleh Mandi wajib");
    expect(shown).toMatch(/name="allowsMenstruation" checked=""/);
    expect(shown).toContain('name="allowsGhusl"/>');
  });
});

describe("Pelanggaran bila telat and Pelanggaran bila tidak hadir", () => {
  const byFloor = { ...TEST_ONE_OFF, byFloorCommanders: true };

  /** The select of that name, with its choices. */
  function selectOf(shown: string, name: string): string {
    const found = new RegExp(`<select name="${name}".*?</select>`).exec(shown);
    return found?.[0] ?? "";
  }

  it("are not on the form while Presensi oleh komandan lantai is not ticked", () => {
    const shown = form({ isRoutine: true, activity: null });
    expect(shown).not.toContain("Pelanggaran bila telat");
    expect(shown).not.toContain("Pelanggaran bila tidak hadir");
  });

  it("offer Tidak ada first, then the types that are on with their points", () => {
    const shown = form({ isRoutine: false, activity: byFloor });

    expect(shown).toContain("Pelanggaran bila telat");
    expect(shown).toContain("Pelanggaran bila tidak hadir");
    for (const name of ["lateTypeId", "absentTypeId"]) {
      const choices = selectOf(shown, name).match(/<option.*?<\/option>/g);
      expect(choices).toEqual([
        '<option value="" selected="">Tidak ada</option>',
        `<option value="${LATE_TYPE}">Terlambat uji · 1 poin</option>`,
        `<option value="${ABSENT_TYPE}">Tidak mengikuti uji · 5 poin</option>`,
      ]);
    }
  });

  it("hold the types of the activity, and start at Tidak ada for one switched off since", () => {
    const activity = {
      ...byFloor,
      lateTypeId: LATE_TYPE,
      absentTypeId: OFF_TYPE,
    };
    const shown = form({ isRoutine: false, activity });

    expect(selectOf(shown, "lateTypeId")).toContain(
      `<option value="${LATE_TYPE}" selected="">`,
    );
    expect(selectOf(shown, "absentTypeId")).toContain(
      '<option value="" selected="">Tidak ada',
    );
  });
});

describe("Agama peserta and Prodi peserta", () => {
  it("start at Semua agama and Semua prodi, with no religion or study program to tick", () => {
    const shown = form({ isRoutine: false, activity: null });

    expect(shown).toMatch(/name="allReligions" checked=""/);
    expect(shown).toMatch(/name="allStudyPrograms" checked=""/);
    expect(shown).toContain("Semua agama");
    expect(shown).toContain("Semua prodi");
    expect(shown).not.toContain('name="religions"');
    expect(shown).not.toContain('name="studyProgramIds"');
  });

  it("offer every religion and every study program, those of the activity ticked", () => {
    const activity = {
      ...TEST_ROW,
      religions: ["islam" as const],
      studyProgramIds: [9],
      studyProgramNames: ["D4 Akuntansi Sektor Publik"],
    };
    const shown = form({ isRoutine: true, activity });

    expect(shown).toContain('name="allReligions"/>');
    expect(shown).toContain('name="allStudyPrograms"/>');
    for (const words of [
      ">Islam<",
      ">Kristen Protestan<",
      ">Katolik<",
      ">Hindu<",
      ">Buddha<",
      ">Konghucu<",
      ">D3 Pajak<",
      ">D4 Akuntansi Sektor Publik<",
    ]) {
      expect(shown).toContain(words);
    }
    expect(shown).toContain('name="religions" checked="" value="islam"');
    expect(shown).toContain('name="religions" value="hindu"/>');
    expect(shown).toContain('name="studyProgramIds" checked="" value="9"');
    expect(shown).toContain('name="studyProgramIds" value="7"/>');
  });
});

describe("the form of a change", () => {
  it("holds what the activity holds, with the version it was opened with", () => {
    const weekly = {
      ...TEST_ROW,
      pattern: "weekly" as const,
      weekdays: [3],
      daysOff: ["2026-10-21"],
    };
    const shown = form({ isRoutine: true, activity: weekly });

    expect(shown).toContain("Ubah kegiatan rutin</h2>");
    expect(shown).toContain(`name="id" value="${TEST_ROW.id}"`);
    expect(shown).toContain(`name="version" value="${TEST_ROW.version}"`);
    expect(shown).toContain('value="Apel pagi uji"');
    expect(shown).toMatch(/checked=""[^>]*value="3"|value="3"[^>]*checked=""/);
    expect(shown).toContain('name="daysOff" value="2026-10-21"');
    expect(shown).toContain('value="Apel uji"');
    expect(shown).toContain("Simpan perubahan</button>");
  });

  it("shows a day off before today without a way to take it off, and does not send it", () => {
    const withPast = { ...TEST_ROW, daysOff: ["2026-10-01", "2026-10-21"] };
    const shown = form({ isRoutine: true, activity: withPast });

    expect(shown).toContain("1 Okt 2026");
    expect(shown).not.toContain('aria-label="Hapus 1 Okt 2026"');
    expect(shown).not.toContain('value="2026-10-01"');
    expect(shown).toContain('aria-label="Hapus 21 Okt 2026"');
    expect(shown).toContain('name="daysOff" value="2026-10-21"');
  });

  it("holds the Tanggal of a one-off activity", () => {
    const shown = form({ isRoutine: false, activity: TEST_ONE_OFF });

    expect(shown).toContain("Ubah kegiatan non rutin</h2>");
    expect(shown).toContain('name="day" value="2026-10-14"');
    expect(shown).toContain(`value="${TEST_ONE_OFF.startsOn}"`);
  });
});

describe("Jam lain pada hari tertentu", () => {
  const weekend = { weekdays: [0, 6], startTime: "07:30", endTime: "08:30" };

  it("is offered under Selesai on a daily and a weekly activity, with no row yet", () => {
    const daily = form({ isRoutine: true, activity: null });
    const weekly = form({
      isRoutine: true,
      activity: { ...TEST_ROW, pattern: "weekly", weekdays: [1] },
    });

    for (const shown of [daily, weekly]) {
      expect(shown).toContain("Jam lain pada hari tertentu");
      expect(shown).toContain("Tambah jam lain</button>");
      expect(shown.indexOf("Jam lain pada hari tertentu")).toBeGreaterThan(
        shown.indexOf('name="endTime"'),
      );
      expect(shown).not.toContain('name="otherStartTime"');
    }
  });

  it("is not offered on a monthly or a one-off activity", () => {
    const monthly = form({
      isRoutine: true,
      activity: { ...TEST_ROW, pattern: "monthly", monthDay: 1 },
    });
    const oneOff = form({ isRoutine: false, activity: TEST_ONE_OFF });

    expect(monthly).not.toContain("Jam lain pada hari tertentu");
    expect(oneOff).not.toContain("Jam lain pada hari tertentu");
  });

  it("holds the rows of the activity, each with a tick for each day, Mulai, Selesai and Hapus", () => {
    const shown = form({
      isRoutine: true,
      activity: { ...TEST_ROW, otherHours: [weekend] },
    });

    expect(shown).toContain('name="otherStartTime" value="07:30"');
    expect(shown).toContain('name="otherEndTime" value="08:30"');
    for (const weekday of [1, 2, 3, 4, 5]) {
      expect(shown).toContain(
        `name="otherWeekday" value="0:${weekday}"/>${WEEKDAY_WORDS[weekday]}`,
      );
    }
    for (const weekday of [0, 6]) {
      expect(shown).toContain(
        `name="otherWeekday" checked="" value="0:${weekday}"/>`,
      );
    }
    expect(shown).toContain(">Hapus</button>");
  });
});
