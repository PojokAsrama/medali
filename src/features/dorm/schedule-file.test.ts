import { describe, expect, it } from "vitest";
import {
  activitiesOfFile,
  BAD_DAYS_OFF,
  BAD_WEEKDAYS,
  CODE_TOO_LONG,
  END_BEFORE_START,
  EXTRA_CELLS,
  NO_CODE,
  ROWS_DIFFER,
  readScheduleFile,
  TWO_ROWS_EVERY_DAY,
  UNKNOWN_CATEGORY,
  UNKNOWN_RELIGION,
} from "./schedule-file";
import { scheduleTemplateCsv } from "./schedule-file-columns";

const TODAY = "2026-12-28";
const TITLES =
  "kode_kegiatan,nama,kategori,hari,mulai,selesai,lokasi,agama,berlaku_mulai,berlaku_sampai,tanpa_kegiatan";

function read(...rows: string[]) {
  const lines = readScheduleFile([TITLES, ...rows].join("\n"));
  if (!lines.ok) throw new Error(lines.error);
  return activitiesOfFile(lines.value, TODAY);
}

/** A row of an activity, right but for the cells given. */
function row(cells: Record<string, string> = {}): string {
  const right: Record<string, string> = {
    kode_kegiatan: "apel_uji",
    nama: "Apel Uji",
    kategori: "Apel",
    hari: "",
    mulai: "06:30",
    selesai: "07:15",
    lokasi: "Lapangan Uji",
    agama: "",
    berlaku_mulai: "2026-12-28",
    berlaku_sampai: "",
    tanpa_kegiatan: "",
  };
  return TITLES.split(",")
    .map((title) => cells[title] ?? right[title])
    .join(",");
}

describe("activitiesOfFile", () => {
  it("refuses a row with a cell beyond the columns, so no day off is lost", () => {
    const [extra] = read(`${row({ tanpa_kegiatan: "2027-01-01" })},2027-01-02`);

    expect(extra?.read).toEqual({ ok: false, error: EXTRA_CELLS });
  });

  it("names the row whose hours are wrong, also when it is not the first", () => {
    const weekend = { hari: "6", mulai: "09:00", selesai: "08:00" };
    const [activity] = read(row(), row(weekend));

    expect(activity).toMatchObject({
      row: 3,
      read: { ok: false, error: END_BEFORE_START },
    });
  });

  it("reads a row as an activity of Dana Rakca and Cipta Bakti by BAM, wajib hadir and not by the floor commanders", () => {
    expect(read(row())).toEqual([
      {
        row: 2,
        code: "apel_uji",
        name: "Apel Uji",
        read: {
          ok: true,
          value: {
            name: "Apel Uji",
            category: "roll_call",
            location: "Lapangan Uji",
            pattern: "daily",
            weekdays: [],
            monthDay: null,
            startsOn: "2026-12-28",
            endsOn: null,
            daysOff: [],
            startTime: "06:30",
            endTime: "07:15",
            otherHours: [],
            organiser: "bam",
            organiserName: "",
            audience: "dana_rakca_and_cipta_bakti",
            religions: [],
            studyProgramIds: [],
            isRequired: true,
            byFloorCommanders: false,
            allowsMenstruation: false,
            allowsGhusl: false,
            lateTypeId: null,
            absentTypeId: null,
            rundown: [],
          },
        },
      },
    ]);
  });

  it("reads days, religions and Kategori in small letters or with spaces, and leaves out days off gone by", () => {
    const [activity] = read(
      row({
        kategori: "ibadah",
        hari: "5; 1",
        agama: "Hindu; islam",
        berlaku_sampai: "2027-06-30",
        tanpa_kegiatan: "2027-01-01;2026-12-27;2026-12-28",
      }),
    );

    expect(activity?.read).toMatchObject({
      ok: true,
      value: {
        category: "worship",
        pattern: "weekly",
        weekdays: [1, 5],
        religions: ["islam", "hindu"],
        endsOn: "2027-06-30",
        daysOff: ["2026-12-28", "2027-01-01"],
      },
    });
  });

  it("reads more rows of one code as other hours on their days, whichever row comes first", () => {
    const every = row();
    const saturday = row({ hari: "6", mulai: "07:30", selesai: "08:15" });
    const expected = {
      ok: true,
      value: {
        pattern: "daily",
        startTime: "06:30",
        otherHours: [{ weekdays: [6], startTime: "07:30", endTime: "08:15" }],
      },
    };

    for (const rows of [
      [every, saturday],
      [saturday, every],
    ]) {
      const activities = read(...rows);
      expect(activities).toHaveLength(1);
      expect(activities[0]?.read).toMatchObject(expected);
    }
  });

  it("takes the days of every row together when each names its days", () => {
    const [activity] = read(
      row({ hari: "1;2" }),
      row({ hari: "6", mulai: "07:30", selesai: "08:15" }),
    );

    expect(activity?.read).toMatchObject({
      value: {
        pattern: "weekly",
        weekdays: [1, 2, 6],
        otherHours: [{ weekdays: [6] }],
      },
    });
  });

  it.each([
    [{ kode_kegiatan: "" }, NO_CODE],
    [{ kode_kegiatan: "a".repeat(51) }, CODE_TOO_LONG],
    [{ nama: "Ap" }, "Nama kegiatan paling sedikit 3 huruf."],
    [{ kategori: "Upacara" }, UNKNOWN_CATEGORY],
    [{ hari: "7" }, BAD_WEEKDAYS],
    [{ mulai: "6.30" }, "Isi jam mulai, misalnya 16:00."],
    [{ selesai: "06:30" }, "Jam selesai harus setelah jam mulai."],
    [{ agama: "Islam;Lain" }, UNKNOWN_RELIGION],
    [
      { berlaku_mulai: "28/12/2026" },
      "Isi Berlaku mulai dengan tanggal yang benar.",
    ],
    [
      { berlaku_sampai: "2026-12-27" },
      "Berlaku sampai harus sama atau setelah Berlaku mulai.",
    ],
    [{ tanpa_kegiatan: "2027-02-30" }, BAD_DAYS_OFF],
  ])("refuses %o and says why", (cells, error) => {
    expect(read(row(cells))[0]?.read).toEqual({ ok: false, error });
  });

  it("refuses the whole activity for one wrong row, names that row, and keeps the others", () => {
    const other = row({ kode_kegiatan: "senam_uji", nama: "Senam Uji" });
    const differs = row({ hari: "6", lokasi: "Aula Uji" });
    const everyDayTwice = row({ mulai: "08:00", selesai: "09:00" });

    expect(read(row(), other, differs)).toMatchObject([
      { row: 4, code: "apel_uji", read: { ok: false, error: ROWS_DIFFER } },
      { row: 3, code: "senam_uji", read: { ok: true } },
    ]);
    expect(read(row(), everyDayTwice)[0]).toMatchObject({
      row: 3,
      read: { ok: false, error: TWO_ROWS_EVERY_DAY },
    });
    expect(read(row({ hari: "1;2" }), row({ hari: "2" }))[0]).toMatchObject({
      row: 3,
      read: { ok: false, error: "Selasa ada di lebih dari satu baris." },
    });
  });
});

describe("the schedule template", () => {
  it("is itself a file with nothing wrong in it", () => {
    const lines = readScheduleFile(scheduleTemplateCsv());
    if (!lines.ok) throw new Error(lines.error);

    expect(activitiesOfFile(lines.value, TODAY)).toMatchObject([
      { code: "apel_pagi", read: { ok: true } },
    ]);
  });

  it("is refused without one of its columns", () => {
    const text = scheduleTemplateCsv().replace("selesai", "akhir");

    expect(readScheduleFile(text)).toEqual({
      ok: false,
      error:
        "Kolom tidak ditemukan: selesai. Samakan judul kolom dengan templat.",
    });
  });
});
