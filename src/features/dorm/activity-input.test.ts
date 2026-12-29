import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import { religion } from "@/db/schema";
import { RELIGIONS } from "@/religions";
import { parseActivity, type SentActivity } from "./activity-input";
import { SENT_ONE_OFF, SENT_ROUTINE } from "./test-activities";

function refusal(sent: Partial<SentActivity>, base = SENT_ROUTINE) {
  const parsed = parseActivity({ ...base, ...sent });
  return parsed.ok ? null : parsed.error;
}

describe("parseActivity for a repeating activity", () => {
  it("keeps a daily one as sent, without a last day when Berlaku sampai is empty", () => {
    expect(parseActivity(SENT_ROUTINE)).toEqual({
      ok: true,
      value: {
        name: "Apel pagi uji",
        category: "roll_call",
        location: "Lapangan uji",
        pattern: "daily",
        weekdays: [],
        monthDay: null,
        startsOn: "2026-08-01",
        endsOn: null,
        daysOff: [],
        startTime: "05:30",
        endTime: "06:15",
        otherHours: [],
        organiser: "coach",
        organiserName: "Tim Pelatih Uji",
        audience: "all",
        religions: [],
        studyProgramIds: [],
        isRequired: true,
        byFloorCommanders: false,
        allowsMenstruation: false,
        allowsGhusl: false,
        lateTypeId: null,
        absentTypeId: null,
        rundown: [{ time: "05:30", activity: "Apel uji" }],
      },
    });
  });

  it("keeps Presensi oleh komandan lantai as sent", () => {
    const parsed = parseActivity({ ...SENT_ROUTINE, byFloorCommanders: true });
    expect(parsed.ok && parsed.value.byFloorCommanders).toBe(true);
  });

  it("keeps a weekly one on its days, each once and in order", () => {
    const parsed = parseActivity({
      ...SENT_ROUTINE,
      pattern: "weekly",
      weekdays: ["6", "3", "6"],
    });

    expect(parsed).toMatchObject({
      ok: true,
      value: { pattern: "weekly", weekdays: [3, 6], monthDay: null },
    });
  });

  it.each(["1", "28"])("keeps a monthly one on the %s of the month", (day) => {
    const parsed = parseActivity({
      ...SENT_ROUTINE,
      pattern: "monthly",
      monthDay: day,
    });

    expect(parsed).toMatchObject({
      ok: true,
      value: { pattern: "monthly", weekdays: [], monthDay: Number(day) },
    });
  });

  it("keeps the days off each once and in order, and a Berlaku sampai on the first day", () => {
    const parsed = parseActivity({
      ...SENT_ROUTINE,
      endsOn: "2026-08-01",
      daysOff: ["2026-10-20", "2026-10-08", "2026-10-20"],
    });

    expect(parsed).toMatchObject({
      ok: true,
      value: { endsOn: "2026-08-01", daysOff: ["2026-10-08", "2026-10-20"] },
    });
  });

  it("leaves out a line of Rincian kegiatan without an activity, and trims what was typed", () => {
    const parsed = parseActivity({
      ...SENT_ROUTINE,
      name: "  Apel pagi uji  ",
      rundownTimes: [" 05:30 ", "06:00", ""],
      rundownActivities: [" Apel ", "", "Penutup"],
    });

    expect(parsed).toMatchObject({
      ok: true,
      value: {
        name: "Apel pagi uji",
        rundown: [
          { time: "05:30", activity: "Apel" },
          { time: "", activity: "Penutup" },
        ],
      },
    });
  });
});

describe("parseActivity for a one-off activity", () => {
  it("keeps its Tanggal as its first and last day, with no pattern, no Berlaku and no day off", () => {
    const parsed = parseActivity({
      ...SENT_ONE_OFF,
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      weekdays: ["1"],
      daysOff: ["2026-10-21"],
    });

    expect(parsed).toMatchObject({
      ok: true,
      value: {
        pattern: "once",
        weekdays: [],
        monthDay: null,
        startsOn: "2026-10-20",
        endsOn: "2026-10-20",
        daysOff: [],
      },
    });
  });

  it("refuses one without a real Tanggal", () => {
    expect(refusal({ day: "2026-02-30" }, SENT_ONE_OFF)).toBe(
      "Isi tanggal kegiatan dengan tanggal yang benar.",
    );
  });
});

describe("parseActivity and the days off one form sends", () => {
  function pastDays(count: number): string[] {
    return Array.from({ length: count }, (_, place) =>
      daysAfter("2000-01-01", place),
    );
  }

  it("takes 100 of them", () => {
    expect(refusal({ daysOff: pastDays(100) })).toBeNull();
  });

  it.each([101, 40_000])(
    "refuses %i of them, a hand-made request, with a message",
    (count) => {
      expect(refusal({ daysOff: pastDays(count) })).toBe(
        "Hari tanpa kegiatan yang dikirim sekaligus paling banyak 100 tanggal.",
      );
    },
  );
});

describe("parseActivity for Agama peserta and Prodi peserta", () => {
  function kept(sent: Partial<SentActivity>) {
    const parsed = parseActivity({ ...SENT_ROUTINE, ...sent });
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.value;
  }

  it("offers every Agama a student is kept with", () => {
    expect(RELIGIONS).toEqual(religion.enumValues);
  });

  it("keeps Semua agama and Semua prodi as no religion and no study program", () => {
    const value = kept({
      allReligions: true,
      religions: ["islam"],
      allStudyPrograms: true,
      studyProgramIds: ["3"],
    });

    expect(value.religions).toEqual([]);
    expect(value.studyProgramIds).toEqual([]);
  });

  it("keeps the religions ticked once each, in the order of the form", () => {
    const value = kept({
      allReligions: false,
      religions: ["hindu", "islam", "hindu"],
    });

    expect(value.religions).toEqual(["islam", "hindu"]);
  });

  it("keeps the study programs ticked once each, in order", () => {
    const value = kept({
      allStudyPrograms: false,
      studyProgramIds: ["12", "3", "12"],
    });

    expect(value.studyProgramIds).toEqual([3, 12]);
  });

  it.each<[Partial<SentActivity>, string]>([
    [
      { allReligions: false, religions: [] },
      "Pilih minimal satu agama peserta, atau Semua agama.",
    ],
    [
      { allReligions: false, religions: ["islam", "kejawen"] },
      "Pilih agama peserta dari daftar.",
    ],
    [
      { allStudyPrograms: false, studyProgramIds: [] },
      "Pilih minimal satu prodi peserta, atau Semua prodi.",
    ],
    [
      { allStudyPrograms: false, studyProgramIds: ["D3 Pajak"] },
      "Pilih prodi peserta dari daftar.",
    ],
    [
      { allStudyPrograms: false, studyProgramIds: ["0"] },
      "Pilih prodi peserta dari daftar.",
    ],
  ])("refuses %j", (sent, error) => {
    expect(refusal(sent)).toBe(error);
  });
});

describe("parseActivity refuses", () => {
  it.each([
    [
      "a name under 3 letters",
      { name: " Ab " },
      "Nama kegiatan paling sedikit 3 huruf.",
    ],
    [
      "an end time that is the start time",
      { endTime: "05:30" },
      "Jam selesai harus setelah jam mulai.",
    ],
    [
      "an end time before the start time",
      { endTime: "05:00" },
      "Jam selesai harus setelah jam mulai.",
    ],
    [
      "Berlaku sampai before Berlaku mulai",
      { endsOn: "2026-07-31" },
      "Berlaku sampai harus sama atau setelah Berlaku mulai.",
    ],
    [
      "Mingguan with no day",
      { pattern: "weekly", weekdays: [] },
      "Pilih minimal satu hari untuk pola mingguan.",
    ],
  ])("%s, with a message", (_kind, sent, message) => {
    expect(refusal(sent)).toBe(message);
  });

  it.each([
    ["a name too long", { name: "a".repeat(101) }],
    ["a Kategori not on the list", { category: "party" }],
    ["a place too long", { location: "a".repeat(101) }],
    ["a pattern not on the list", { pattern: "yearly" }],
    ["a day of the week 7", { pattern: "weekly", weekdays: ["7"] }],
    ["the 29th of the month", { pattern: "monthly", monthDay: "29" }],
    ["the 0th of the month", { pattern: "monthly", monthDay: "0" }],
    ["no Berlaku mulai", { startsOn: "" }],
    ["a Berlaku sampai that is no day", { endsOn: "besok" }],
    ["a day off that is no day", { daysOff: ["2026-13-01"] }],
    ["a start hour that is no hour", { startTime: "24:00" }],
    ["an end hour that is no hour", { endTime: "7:30" }],
    ["a penanggung jawab not on the list", { organiser: "dosen" }],
    [
      "a name of the penanggung jawab too long",
      { organiserName: "a".repeat(101) },
    ],
    ["a Peserta not on the list", { audience: "staf" }],
    ["lines of Rincian kegiatan that do not pair up", { rundownTimes: [] }],
    [
      "more than 20 lines of Rincian kegiatan",
      {
        rundownTimes: Array.from({ length: 21 }, () => "07:00"),
        rundownActivities: Array.from({ length: 21 }, () => "Apel"),
      },
    ],
  ])("%s", (_kind, sent) => {
    expect(refusal(sent)).not.toBeNull();
  });
});

describe("parseActivity for Presensi oleh komandan lantai", () => {
  it("keeps the box of a one-off activity as sent", () => {
    const ticked = parseActivity({ ...SENT_ONE_OFF, byFloorCommanders: true });
    const plain = parseActivity(SENT_ONE_OFF);
    expect(ticked.ok && ticked.value.byFloorCommanders).toBe(true);
    expect(plain.ok && plain.value.byFloorCommanders).toBe(false);
  });

  it("keeps the Agama peserta of an activity with the box as ticked, Semua agama among them, not Islam by itself", () => {
    const box = { ...SENT_ONE_OFF, byFloorCommanders: true };
    const every = parseActivity(box);
    const some = parseActivity({
      ...box,
      allReligions: false,
      religions: ["hindu", "buddhist"],
    });

    expect(every.ok && every.value.religions).toEqual([]);
    expect(some.ok && some.value.religions).toEqual(["hindu", "buddhist"]);
  });
});

describe("parseActivity for Boleh Haid and Boleh Mandi wajib", () => {
  it("keeps both boxes as sent on an activity with Presensi oleh komandan lantai", () => {
    const box = { ...SENT_ONE_OFF, byFloorCommanders: true };
    const both = parseActivity({
      ...box,
      allowsMenstruation: true,
      allowsGhusl: true,
    });
    const none = parseActivity(box);

    expect(both.ok && both.value.allowsMenstruation).toBe(true);
    expect(both.ok && both.value.allowsGhusl).toBe(true);
    expect(none.ok && none.value.allowsMenstruation).toBe(false);
    expect(none.ok && none.value.allowsGhusl).toBe(false);
  });

  it("drops both boxes on an activity without Presensi oleh komandan lantai", () => {
    const parsed = parseActivity({
      ...SENT_ONE_OFF,
      allowsMenstruation: true,
      allowsGhusl: true,
    });

    expect(parsed.ok && parsed.value.allowsMenstruation).toBe(false);
    expect(parsed.ok && parsed.value.allowsGhusl).toBe(false);
  });
});

describe("parseActivity for Pelanggaran bila telat and bila tidak hadir", () => {
  const LATE = "00000000-0000-4000-8000-00000000c0de";
  const ABSENT = "00000000-0000-4000-8000-00000000c0df";
  const TYPES = { lateTypeId: LATE, absentTypeId: ABSENT };

  it("keeps both types on an activity with Presensi oleh komandan lantai, in small letters", () => {
    const parsed = parseActivity({
      ...SENT_ONE_OFF,
      byFloorCommanders: true,
      lateTypeId: LATE.toUpperCase(),
      absentTypeId: ABSENT,
    });

    expect(parsed.ok && parsed.value).toMatchObject(TYPES);
  });

  it("keeps Tidak ada as no type, each on its own", () => {
    const parsed = parseActivity({
      ...SENT_ONE_OFF,
      ...TYPES,
      byFloorCommanders: true,
      lateTypeId: "",
    });

    expect(parsed.ok && parsed.value).toMatchObject({
      lateTypeId: null,
      absentTypeId: ABSENT,
    });
  });

  it("drops both on an activity without Presensi oleh komandan lantai", () => {
    const parsed = parseActivity({ ...SENT_ONE_OFF, ...TYPES });

    expect(parsed.ok && parsed.value).toMatchObject({
      lateTypeId: null,
      absentTypeId: null,
    });
  });

  it.each(["lateTypeId", "absentTypeId"])(
    "refuses a hand-made %s that is no key of a type",
    (field) => {
      const sent = { byFloorCommanders: true, [field]: "Terlambat apel" };
      expect(refusal(sent)).toBe(
        "Pilih jenis pelanggaran dari daftar, atau Tidak ada.",
      );
    },
  );
});

/** "Jam lain pada hari tertentu" as the form sends it: row and day ticks. */
function otherRows(rows: [string[], string, string][]): Partial<SentActivity> {
  return {
    otherWeekdays: rows.flatMap(([weekdays], row) =>
      weekdays.map((weekday) => `${row}:${weekday}`),
    ),
    otherStartTimes: rows.map(([, startTime]) => startTime),
    otherEndTimes: rows.map(([, , endTime]) => endTime),
  };
}

describe("parseActivity for Jam lain pada hari tertentu", () => {
  it("keeps the rows of a daily one, each day once and in order", () => {
    const parsed = parseActivity({
      ...SENT_ROUTINE,
      ...otherRows([
        [["6", "0", "6"], "07:30", "08:30"],
        [["5"], "05:00", "05:30"],
      ]),
    });

    expect(parsed.ok && parsed.value.otherHours).toEqual([
      { weekdays: [0, 6], startTime: "07:30", endTime: "08:30" },
      { weekdays: [5], startTime: "05:00", endTime: "05:30" },
    ]);
  });

  it("keeps a row of a weekly one on its own days", () => {
    const parsed = parseActivity({
      ...SENT_ROUTINE,
      pattern: "weekly",
      weekdays: ["3", "6"],
      ...otherRows([[["6"], "07:30", "08:30"]]),
    });

    expect(parsed.ok && parsed.value.otherHours).toEqual([
      { weekdays: [6], startTime: "07:30", endTime: "08:30" },
    ]);
  });

  it("keeps none when no row is sent", () => {
    const parsed = parseActivity(SENT_ROUTINE);
    expect(parsed.ok && parsed.value.otherHours).toEqual([]);
  });

  it.each<[string, Partial<SentActivity>, string]>([
    [
      "a day the activity does not take place on",
      {
        pattern: "weekly",
        weekdays: ["3"],
        ...otherRows([[["6"], "07:30", "08:30"]]),
      },
      "Sabtu bukan hari kegiatan ini. Hapus centang Sabtu di jam lain.",
    ],
    [
      "a day already in another row",
      otherRows([
        [["0", "6"], "07:30", "08:30"],
        [["6"], "09:00", "10:00"],
      ]),
      "Sabtu dicentang di lebih dari satu baris jam lain.",
    ],
    [
      "a row without a day",
      otherRows([[[], "07:30", "08:30"]]),
      "Centang minimal satu hari pada setiap baris jam lain.",
    ],
    [
      "a row that ends before it starts",
      otherRows([[["6"], "08:30", "07:30"]]),
      "Jam selesai pada jam lain harus setelah jam mulai.",
    ],
    [
      "a row that ends when it starts",
      otherRows([[["6"], "07:30", "07:30"]]),
      "Jam selesai pada jam lain harus setelah jam mulai.",
    ],
    [
      "a row of a monthly one",
      {
        pattern: "monthly",
        monthDay: "1",
        ...otherRows([[["6"], "07:30", "08:30"]]),
      },
      "Jam lain pada hari tertentu hanya untuk pola Harian atau Mingguan.",
    ],
  ])("refuses %s, with a message", (_kind, sent, message) => {
    expect(refusal(sent)).toBe(message);
  });

  it("refuses a row of a one-off activity", () => {
    const sent = otherRows([[["3"], "07:30", "08:30"]]);
    expect(refusal(sent, SENT_ONE_OFF)).toBe(
      "Jam lain pada hari tertentu hanya untuk pola Harian atau Mingguan.",
    );
  });

  it.each<[string, Partial<SentActivity>]>([
    ["a start hour that is no hour", otherRows([[["6"], "7:30", "08:30"]])],
    ["an end hour that is no hour", otherRows([[["6"], "07:30", "24:00"]])],
    [
      "hours that do not pair up",
      { ...otherRows([[["6"], "07:30", "08:30"]]), otherEndTimes: [] },
    ],
    [
      "a day of a row not sent",
      { ...otherRows([[["6"], "07:30", "08:30"]]), otherWeekdays: ["1:6"] },
    ],
    [
      "a day of the week 7",
      { ...otherRows([[["6"], "07:30", "08:30"]]), otherWeekdays: ["0:7"] },
    ],
    [
      "more than 7 rows",
      otherRows(
        Array.from({ length: 8 }, (_, row): [string[], string, string] => [
          [String(row % 7)],
          "07:30",
          "08:30",
        ]),
      ),
    ],
  ])("refuses %s", (_kind, sent) => {
    expect(refusal(sent)).not.toBeNull();
  });
});
