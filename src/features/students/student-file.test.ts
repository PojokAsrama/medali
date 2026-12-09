// Sample NIMs of this file: 9900001600 to 9900001699, and 9900300000 to 9900301099.
import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES } from "@/files/csv-file";
import {
  readStudentFile,
  skipRegistered,
  skipUsedEmails,
  sortRegistered,
} from "./student-file";
import { templateCsv } from "./student-file-columns";
import { cohortChoices } from "./student-input";
import type { RegisteredStudent } from "./student-update";

const context = {
  programs: [
    { id: 3, name: "Prodi Uji Satu" },
    { id: 7, name: "Manajemen Keuangan Negara STR" },
  ],
  cohortYears: cohortChoices(2026),
  campusEnding: "@kampus.example",
  today: "2026-11-10",
};

const TITLES =
  "nim,nama,prodi,jalur,jenis_kelamin,angkatan,kelas,provinsi,instansi_asal,afirmasi,pembibitan,internasional,status,agama,tanggal_lahir,tempat_lahir,semester,tahapan";

/**
 * The cells of a valid row for a made-up student, in the order of TITLES,
 * with some columns set otherwise.
 */
function cellsOf(nim: string, changed: Record<number, string>): string[] {
  const cells = [
    nim,
    "Berkas Uji",
    "Prodi Uji Satu",
    "Reguler",
    "L",
    "2026",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "Islam",
    "08/17/2005",
    "Kota Contoh",
    "1",
    "Penanaman",
  ];
  for (const [place, text] of Object.entries(changed)) {
    cells[Number(place)] = text;
  }
  return cells;
}

/** A valid row in the order of TITLES, with some columns set otherwise. */
function row(nim: string, changed: Record<number, string> = {}): string {
  return cellsOf(nim, changed).join(",");
}

/** A valid row in the order of the template, for a file with no titles. */
function untitledRow(nim: string, email = ""): string {
  const cells = cellsOf(nim, {});
  return [...cells.slice(0, 13), email, ...cells.slice(13)].join(",");
}

function read(...lines: string[]) {
  const result = readStudentFile(lines.join("\n"), context);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

/** Why the row of a new student is skipped, once no NIM is found registered. */
function reasonFor(changed: Record<number, string>): string | undefined {
  const rows = read(TITLES, row("9900001601", changed));
  return sortRegistered(rows, new Map(), context.today).skipped[0]?.reason;
}

describe("readStudentFile", () => {
  it("reads the template: its example row is ready", () => {
    const result = readStudentFile(templateCsv(), context);

    expect(result).toEqual({
      ok: true,
      value: {
        ready: [
          {
            row: 2,
            student: {
              nim: "4121260001",
              name: "Nama Mahasiswa",
              email: null,
              studyProgramId: 7,
              entryPath: "regular",
              sex: "female",
              religion: "islam",
              birthDate: "2005-08-17",
              birthPlace: "Kota Contoh",
              cohortYear: 2026,
              className: "1-01",
              province: "Jawa Barat",
              originAgency: null,
              status: "active",
              semester: 1,
              stage: 1,
              isAffirmation: false,
              isSeedling: false,
              isInternational: false,
              isBlended: false,
            },
          },
        ],
        skipped: [],
        registered: [],
        updated: [],
        unchanged: [],
        incomplete: [],
        repeated: 0,
      },
    });
  });

  it("reads each column in the spellings the notes allow", () => {
    const line = row("9900001602", {
      1: "  Berkas   Uji Dua ",
      2: "prodi  uji SATU",
      3: "alih program",
      4: "Perempuan",
      5: "25",
      6: "2-03",
      7: "jawa barat",
      8: "direktorat jenderal pajak",
      9: "Ya",
      10: "1",
      11: "tidak",
      12: "Non Aktif",
      13: "  kristen KATOLIK ",
      14: " 01/31/2004 ",
      15: "  Kabupaten   Contoh ",
    });

    expect(read(TITLES, line).ready[0]?.student).toEqual({
      nim: "9900001602",
      name: "Berkas Uji Dua",
      email: null,
      studyProgramId: 3,
      entryPath: "transfer",
      sex: "female",
      religion: "catholic",
      birthDate: "2004-01-31",
      birthPlace: "Kabupaten Contoh",
      cohortYear: 2025,
      className: "2-03",
      province: "Jawa Barat",
      originAgency: "Direktorat Jenderal Pajak",
      status: "inactive",
      semester: 1,
      stage: 1,
      isAffirmation: true,
      isSeedling: true,
      isInternational: false,
      isBlended: false,
    });
  });

  it.each([
    ["nonaktif", "inactive"],
    ["NON AKTIF", "inactive"],
    ["  non   aktif ", "inactive"],
    [" Cuti ", "on_leave"],
    ["C U T I", "on_leave"],
    ["AKTIF", "active"],
    [" a ktif ", "active"],
  ])(
    "reads the Status %j without minding capitals or spaces",
    (cell, status) => {
      const line = row("9900001604", { 12: cell });

      expect(read(TITLES, line).ready[0]?.student.status).toBe(status);
    },
  );

  it.each([
    ["3", "Penumbuhan", 3, 2],
    [" Semester 8 ", " pematangan ", 8, 4],
    ["SEMESTER  2", "PENANAMAN", 2, 1],
    ["semester5", "Pengembangan", 5, 3],
  ])(
    "reads the Semester %j and the Tahapan %j without minding capitals or spaces",
    (semester, tahapan, semesterNo, stageNo) => {
      const line = row("9900001605", { 16: semester, 17: tahapan });

      expect(read(TITLES, line).ready[0]?.student).toMatchObject({
        semester: semesterNo,
        stage: stageNo,
      });
    },
  );

  it("takes an empty jalur as Reguler and an empty status as Aktif", () => {
    const line = row("9900001603", { 3: "", 4: "pria", 12: "cuti" });

    expect(read(TITLES, line).ready[0]?.student).toMatchObject({
      entryPath: "regular",
      sex: "male",
      status: "on_leave",
    });
  });

  it.each([
    [
      "a NIM that is not 10 digits",
      { 0: "99000016" },
      "NIM harus 10 digit angka.",
    ],
    ["a missing name", { 1: "" }, "Nama wajib diisi."],
    [
      "an unknown program studi",
      { 2: "Prodi Lain" },
      "Program studi tidak dikenal: Prodi Lain.",
    ],
    [
      "an unknown jalur",
      { 3: "Mandiri" },
      "Jalur harus Reguler atau Alih program.",
    ],
    ["an unknown jenis kelamin", { 4: "X" }, "Jenis kelamin harus L atau P."],
    [
      "an angkatan outside the choices",
      { 5: "2019" },
      "Angkatan harus 2021 sampai 2026.",
    ],
    [
      "an angkatan that is no year",
      { 5: "baru" },
      "Angkatan harus 2021 sampai 2026.",
    ],
    [
      "a kelas that is too long",
      { 6: "x".repeat(51) },
      "Kelas akademik paling banyak 50 karakter.",
    ],
    [
      "an unknown provinsi",
      { 7: "Atlantis" },
      "Provinsi tidak dikenal: Atlantis.",
    ],
    [
      "an unknown instansi asal",
      { 8: "Kantor Lain" },
      "Instansi asal tidak dikenal: Kantor Lain.",
    ],
    [
      "an unknown status",
      { 12: "Lulus" },
      "Status harus Aktif, Cuti, atau Non Aktif.",
    ],
    ["an empty Agama", { 13: "" }, "Agama wajib diisi."],
    ["an unknown Agama", { 13: "Lainnya" }, "Agama tidak dikenal: Lainnya."],
    [
      "the old Agama name Kristen",
      { 13: "Kristen" },
      "Agama tidak dikenal: Kristen.",
    ],
    [
      "the old Agama name Katolik",
      { 13: "Katolik" },
      "Agama tidak dikenal: Katolik.",
    ],
    ["an empty Tanggal lahir", { 14: "" }, "Tanggal lahir wajib diisi."],
    [
      "a Tanggal lahir not written MM/DD/YYYY",
      { 14: "17-08-2005" },
      "Tanggal lahir harus ditulis MM/DD/YYYY: 17-08-2005.",
    ],
    [
      "a Tanggal lahir written day first",
      { 14: "17/08/2005" },
      "Tanggal lahir tidak ada di kalender: 17/08/2005.",
    ],
    [
      "a Tanggal lahir that does not exist",
      { 14: "02/30/2005" },
      "Tanggal lahir tidak ada di kalender: 02/30/2005.",
    ],
    [
      "a Tanggal lahir after today",
      { 14: "01/01/2027" },
      "Tanggal lahir tidak boleh setelah hari ini: 01/01/2027.",
    ],
    ["an empty Tempat lahir", { 15: "" }, "Tempat lahir wajib diisi."],
    ["a Tempat lahir of spaces", { 15: "   " }, "Tempat lahir wajib diisi."],
    ["an empty Semester", { 16: "" }, "Semester wajib diisi."],
    [
      "Semester 13",
      { 16: "13" },
      "Semester harus Semester 1 sampai Semester 12: 13.",
    ],
    [
      "a Semester that is no number",
      { 16: "tiga" },
      "Semester harus Semester 1 sampai Semester 12: tiga.",
    ],
    ["an empty Tahapan", { 17: " " }, "Tahapan wajib diisi."],
    ["an unknown Tahapan", { 17: "Lulus" }, "Tahapan tidak dikenal: Lulus."],
    [
      "a Tempat lahir longer than 60 characters",
      { 15: "K".repeat(61) },
      "Tempat lahir paling banyak 60 karakter.",
    ],
  ])("skips a row with %s, and says why", (_kind, changed, reason) => {
    expect(reasonFor(changed)).toBe(reason);
  });

  it("refuses the stored words of a choice: a file holds the words on screen", () => {
    expect(reasonFor({ 3: "transfer" })).toBe(
      "Jalur harus Reguler atau Alih program.",
    );
    expect(reasonFor({ 4: "male" })).toBe("Jenis kelamin harus L atau P.");
    expect(reasonFor({ 12: "active" })).toBe(
      "Status harus Aktif, Cuti, atau Non Aktif.",
    );
    expect(reasonFor({ 13: "protestant" })).toBe(
      "Agama tidak dikenal: protestant.",
    );
  });

  it("names no text when the cell of a choice is empty", () => {
    expect(reasonFor({ 2: "" })).toBe("Program studi tidak dikenal.");
    expect(reasonFor({ 4: "" })).toBe("Jenis kelamin harus L atau P.");
  });

  it("names the text of a cell on one line and cut short", () => {
    const long = `Prodi   ${"x".repeat(60)}`;

    expect(reasonFor({ 2: long })).toBe(
      `Program studi tidak dikenal: Prodi ${"x".repeat(34)}.`,
    );
  });

  it("takes a first row with any known title as the titles, and names a missing nim", () => {
    const titles = TITLES.replace("nim,", "nomor,");

    expect(
      readStudentFile([titles, row("9900001615")].join("\n"), context),
    ).toEqual({
      ok: false,
      error: "Kolom tidak ditemukan: nim. Samakan judul kolom dengan templat.",
    });
    const other = readStudentFile(
      ["no,jk,program studi", "1,L,Prodi Uji Satu"].join("\n"),
      context,
    );
    expect(!other.ok && other.error).toContain("Kolom tidak ditemukan: nim,");
  });

  it("reads a first row that starts with a NIM as a student, whatever its cells say", () => {
    const rows = read(
      untitledRow("9900001618").replace("Berkas Uji", "Status"),
      untitledRow("9900001619"),
    );

    expect(rows.skipped).toEqual([]);
    expect(rows.ready.map(({ row, student }) => [row, student.nim])).toEqual([
      [1, "9900001618"],
      [2, "9900001619"],
    ]);
  });

  it("refuses a file with a quote that is never closed, and reads no row of it", () => {
    const text = [
      TITLES,
      row("9900001620"),
      row("9900001621", { 1: '"Berkas Uji' }),
      row("9900001622"),
    ].join("\n");

    expect(readStudentFile(text, context)).toEqual({
      ok: false,
      error:
        "Tanda kutip di baris 3 tidak ditutup. Perbaiki berkas, lalu unggah lagi.",
    });
  });

  it("gives each skipped row its number in the file and its NIM, cut short", () => {
    const rows = read(
      TITLES,
      row("9900001604"),
      "",
      row("12", { 1: "Berkas Uji Tiga" }),
      row("9".repeat(40)),
    );

    expect(rows.ready.map((ready) => ready.row)).toEqual([2]);
    expect(rows.skipped).toEqual([
      { row: 4, nim: "12", reason: "NIM harus 10 digit angka." },
      { row: 5, nim: "9".repeat(20), reason: "NIM harus 10 digit angka." },
    ]);
  });

  it("uses the last row of a NIM that is in the file twice, and counts the others", () => {
    const rows = read(
      TITLES,
      row("9900001605", { 1: "Berkas Uji Awal" }),
      row("9900001606"),
      row("9900001605", { 1: "Berkas Uji Akhir" }),
    );

    expect(rows.repeated).toBe(1);
    expect(rows.ready.map(({ row, student }) => [row, student.name])).toEqual([
      [4, "Berkas Uji Akhir"],
      [3, "Berkas Uji"],
    ]);
  });

  it("follows the titles of the first row, in any order and spelling", () => {
    const rows = read(
      "Status;JK;Program Studi;Nama;NIM;angkatan;jalur;kelas;provinsi;instansi;afirmasi;pembibitan;internasional;Agama;Tanggal Lahir;Tempat Lahir;catatan;Tahapan;Semester",
      "Cuti;P;Prodi Uji Satu;Berkas Uji Empat;9900001607;2026;;;;;;;;KRISTEN PROTESTAN;12/01/2006;Kota Contoh;abaikan;Penanaman;1",
    );

    expect(rows.skipped).toEqual([]);
    expect(rows.ready[0]?.student).toMatchObject({
      nim: "9900001607",
      name: "Berkas Uji Empat",
      sex: "female",
      religion: "protestant",
      birthDate: "2006-12-01",
      birthPlace: "Kota Contoh",
      status: "on_leave",
    });
  });

  it("reads the columns in the order of the template when no row names them", () => {
    const rows = read(untitledRow("9900001608"), untitledRow("9900001609"));

    expect(rows.ready.map(({ row, student }) => [row, student.nim])).toEqual([
      [1, "9900001608"],
      [2, "9900001609"],
    ]);
  });

  it("reads the column email wherever the titles put it, kept in small letters", () => {
    const rows = read(
      `email,${TITLES}`,
      `Berkas.Uji@Kampus.Example,${row("9900001623")}`,
      `,${row("9900001624")}`,
    );

    expect(rows.skipped).toEqual([]);
    expect(
      rows.ready.map(({ student }) => [student.nim, student.email]),
    ).toEqual([
      ["9900001623", "berkas.uji@kampus.example"],
      ["9900001624", null],
    ]);
  });

  it("reads email, then agama, tanggal_lahir and tempat_lahir, as the last columns when no row names the columns", () => {
    const rows = read(
      untitledRow("9900001625", "berkas.uji@kampus.example"),
      untitledRow("9900001626"),
    );

    expect(
      rows.ready.map(({ student }) => [student.nim, student.email]),
    ).toEqual([
      ["9900001625", "berkas.uji@kampus.example"],
      ["9900001626", null],
    ]);
  });

  it("skips a row with a wrong address, in the words of the form", () => {
    const rows = read(
      `${TITLES},email`,
      `${row("9900001627")},berkas.uji`,
      `${row("9900001628")},berkas.uji@luar.example`,
      `${row("9900001629")},`,
    );

    expect(rows.ready.map(({ student }) => student.nim)).toEqual([
      "9900001629",
    ]);
    expect(rows.skipped).toEqual([
      { row: 2, nim: "9900001627", reason: "Alamat email tidak valid." },
      { row: 3, nim: "9900001628", reason: "Gunakan alamat email kampus." },
    ]);
  });

  it("refuses a file whose titles lack a column, and names it", () => {
    const result = readStudentFile(
      `nim,nama,prodi,jalur,angkatan\n${row("9900001610")}`,
      context,
    );

    expect(result).toEqual({
      ok: false,
      error:
        "Kolom tidak ditemukan: jenis_kelamin, kelas, provinsi, instansi_asal, afirmasi, pembibitan, internasional, status, agama, tanggal_lahir, tempat_lahir, semester, tahapan. Samakan judul kolom dengan templat.",
    });
  });

  it("refuses a file whose titles lack agama, and names it", () => {
    const titles = TITLES.replace(",agama", "");

    expect(
      readStudentFile([titles, row("9900001630")].join("\n"), context),
    ).toEqual({
      ok: false,
      error:
        "Kolom tidak ditemukan: agama. Samakan judul kolom dengan templat.",
    });
  });

  it("refuses a file whose titles lack tanggal_lahir, and names it", () => {
    const titles = TITLES.replace(",tanggal_lahir", "");

    expect(
      readStudentFile([titles, row("9900001638")].join("\n"), context),
    ).toEqual({
      ok: false,
      error:
        "Kolom tidak ditemukan: tanggal_lahir. Samakan judul kolom dengan templat.",
    });
  });

  it("refuses a file whose titles lack tempat_lahir, and names it", () => {
    const titles = TITLES.replace(",tempat_lahir", "");

    expect(
      readStudentFile([titles, row("9900001639")].join("\n"), context),
    ).toEqual({
      ok: false,
      error:
        "Kolom tidak ditemukan: tempat_lahir. Samakan judul kolom dengan templat.",
    });
  });

  it.each([
    ["nothing", ""],
    ["only empty rows", "\n , ,\n\n"],
    ["only the titles", `${TITLES}\n`],
  ])("refuses a file that holds %s", (_kind, text) => {
    expect(readStudentFile(text, context)).toEqual({
      ok: false,
      error:
        "Berkas tidak berisi baris mahasiswa. Isi berkas sesuai templat, lalu unggah lagi.",
    });
  });

  it("reads a file of more than 1.000 rows, as many as fit in 1 MB, in a few seconds at most", () => {
    const lines = [TITLES];
    let size = TITLES.length;
    for (let index = 0; ; index += 1) {
      const line = row(String(9900300000 + index));
      if (size + line.length + 1 > MAX_FILE_BYTES) break;
      lines.push(line);
      size += line.length + 1;
    }
    const rows = lines.length - 1;

    const started = performance.now();
    const read = readStudentFile(lines.join("\n"), context);

    expect(performance.now() - started).toBeLessThan(3000);
    expect(rows).toBeGreaterThan(1000);
    expect(read.ok && read.value.ready).toHaveLength(rows);
  });
});

describe("skipRegistered", () => {
  it("skips the rows whose NIM is registered, in the order of the file", () => {
    const rows = read(
      TITLES,
      row("9900001611"),
      row("12"),
      row("9900001612"),
      row("9900001613"),
    );

    const checked = skipRegistered(rows, new Set(["9900001611", "9900001613"]));

    expect(checked.ready.map((ready) => ready.student.nim)).toEqual([
      "9900001612",
    ]);
    expect(checked.skipped).toEqual([
      { row: 3, nim: "12", reason: "NIM harus 10 digit angka." },
    ]);
    expect(checked.registered).toEqual([
      { row: 2, nim: "9900001611", reason: "NIM sudah terdaftar." },
      { row: 5, nim: "9900001613", reason: "NIM sudah terdaftar." },
    ]);
  });

  it("adds to the rows found registered before, in the order of the file", () => {
    const rows = read(TITLES, row("9900001616"), row("9900001617"));

    const first = skipRegistered(rows, new Set(["9900001617"]));
    const second = skipRegistered(first, new Set(["9900001616"]));

    expect(second.ready).toEqual([]);
    expect(second.registered.map((skipped) => skipped.row)).toEqual([2, 3]);
  });

  it("changes nothing when no NIM is registered", () => {
    const rows = read(TITLES, row("9900001614"));

    expect(skipRegistered(rows, new Set())).toEqual(rows);
  });
});

/** A registered student with the data of a valid row of this file. */
function registered(
  nim: string,
  changed: Partial<RegisteredStudent> = {},
): RegisteredStudent {
  return {
    id: `a5f0c8e2-0000-4000-8000-00${nim}`,
    nim,
    name: "Terdaftar Uji",
    entryPath: "regular",
    version: 1,
    removed: false,
    accountId: null,
    email: null,
    religion: "islam",
    birthDate: "2005-08-17",
    birthPlace: "Kota Contoh",
    semester: 1,
    stage: 1,
    semesterInStage: 1,
    className: null,
    province: null,
    originAgency: null,
    status: "active",
    ...changed,
  };
}

describe("sortRegistered", () => {
  it("updates a registered student whose only new data is the Status", () => {
    const rows = read(TITLES, row("9900001665", { 12: "Cuti" }));
    const found = new Map([["9900001665", registered("9900001665")]]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.unchanged).toEqual([]);
    expect(sorted.updated).toEqual([
      {
        row: 2,
        student: found.get("9900001665"),
        update: {
          fields: {
            status: "on_leave",
            semester: 1,
            stage: 1,
            semesterInStage: 1,
            semesterSetOn: context.today,
          },
          email: null,
        },
      },
    ]);
  });

  it("keeps the status of a registered student where the Status cell is empty", () => {
    const rows = read(
      TITLES,
      row("9900001666", { 12: " " }),
      row("9900001667", { 6: "1-01", 13: "" }),
    );
    const onLeave = { status: "on_leave" } as const;
    const found = new Map([
      ["9900001666", registered("9900001666", onLeave)],
      ["9900001667", registered("9900001667", onLeave)],
    ]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.unchanged).toEqual([
      { row: 2, nim: "9900001666", reason: "Datanya sudah sama." },
    ]);
    expect(sorted.updated.map(({ update }) => update)).toEqual([
      { fields: { className: "1-01" }, email: null },
    ]);
  });

  it("skips a registered student's row whose Status is unknown, as today", () => {
    const rows = read(TITLES, row("9900001668", { 12: "Lulus" }));
    const found = new Map([["9900001668", registered("9900001668")]]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.updated).toEqual([]);
    expect(sorted.skipped.map(({ reason }) => reason)).toEqual([
      "Status harus Aktif, Cuti, atau Non Aktif.",
    ]);
  });

  it("sorts the rows of registered students into updated, unchanged and removed", () => {
    const rows = read(
      TITLES,
      row("9900001651"),
      row("9900001652", { 6: "1-01" }),
      row("9900001653"),
      row("9900001654"),
    );
    const found = new Map([
      ["9900001652", registered("9900001652", { religion: null })],
      ["9900001653", registered("9900001653")],
      ["9900001654", registered("9900001654", { removed: true })],
    ]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.ready.map(({ student }) => student.nim)).toEqual([
      "9900001651",
    ]);
    expect(sorted.updated).toEqual([
      {
        row: 3,
        student: found.get("9900001652"),
        update: {
          fields: { religion: "islam", className: "1-01" },
          email: null,
        },
      },
    ]);
    expect(sorted.unchanged).toEqual([
      { row: 4, nim: "9900001653", reason: "Datanya sudah sama." },
    ]);
    expect(sorted.registered).toEqual([
      { row: 5, nim: "9900001654", reason: "NIM sudah terdaftar." },
    ]);
  });

  it("skips the row of a registered student that breaks a rule, as for a new one", () => {
    const rows = read(TITLES, row("9900001655", { 13: "Bukan Agama" }));
    const found = new Map([["9900001655", registered("9900001655")]]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.updated).toEqual([]);
    expect(sorted.skipped).toEqual([
      {
        row: 2,
        nim: "9900001655",
        reason: "Agama tidak dikenal: Bukan Agama.",
      },
    ]);
  });

  it("keeps the Agama, Tanggal lahir and Tempat lahir of a registered student where the row has none", () => {
    const empty = { 6: "1-01", 13: "", 14: "", 15: "" };
    const rows = read(
      TITLES,
      row("9900001656", empty),
      row("9900001657", empty),
    );
    const found = new Map([
      ["9900001656", registered("9900001656", { religion: "hindu" })],
    ]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.updated).toEqual([
      {
        row: 2,
        student: found.get("9900001656"),
        update: { fields: { className: "1-01" }, email: null },
      },
    ]);
    expect(sorted.skipped).toEqual([
      { row: 3, nim: "9900001657", reason: "Agama wajib diisi." },
    ]);
  });

  it("still checks a filled cell of a registered student's row whose Agama is empty", () => {
    const rows = read(
      TITLES,
      row("9900001658", { 13: "", 14: "13/45/2005" }),
      row("9900001659", { 14: "", 13: "Bukan Agama" }),
    );
    const found = new Map([
      ["9900001658", registered("9900001658")],
      ["9900001659", registered("9900001659")],
    ]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.updated).toEqual([]);
    expect(sorted.skipped.map(({ reason }) => reason)).toEqual([
      reasonFor({ 14: "13/45/2005" }),
      "Agama tidak dikenal: Bukan Agama.",
    ]);
  });

  it("keeps the last of a complete and a later incomplete row of one registered student", () => {
    const rows = read(
      TITLES,
      row("9900001661", { 6: "1-01" }),
      row("9900001661", { 6: "2-02", 13: "" }),
    );
    const found = new Map([["9900001661", registered("9900001661")]]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.updated).toEqual([
      {
        row: 3,
        student: found.get("9900001661"),
        update: { fields: { className: "2-02" }, email: null },
      },
    ]);
    expect(sorted.repeated).toBe(1);
    expect(sorted.skipped).toEqual([]);
  });

  it("keeps the last of an incomplete and a later complete row of one registered student", () => {
    const rows = read(
      TITLES,
      row("9900001662", { 6: "1-01", 13: "" }),
      row("9900001662", { 6: "2-02" }),
    );
    const found = new Map([["9900001662", registered("9900001662")]]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.updated.map(({ row, update }) => [row, update])).toEqual([
      [3, { fields: { className: "2-02" }, email: null }],
    ]);
    expect(sorted.repeated).toBe(1);
  });

  it("keeps the last of two incomplete rows of one registered student", () => {
    const rows = read(
      TITLES,
      row("9900001663", { 6: "1-01", 14: "" }),
      row("9900001663", { 6: "2-02", 15: "" }),
    );
    const found = new Map([["9900001663", registered("9900001663")]]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.updated.map(({ row, update }) => [row, update])).toEqual([
      [3, { fields: { className: "2-02" }, email: null }],
    ]);
    expect(sorted.repeated).toBe(1);
  });

  it("keeps an earlier complete row of a new NIM when a later row of it is incomplete", () => {
    const rows = read(TITLES, row("9900001664"), row("9900001664", { 13: "" }));

    const sorted = sortRegistered(rows, new Map(), context.today);

    expect(sorted.ready.map(({ row }) => row)).toEqual([2]);
    expect(sorted.skipped).toEqual([
      { row: 3, nim: "9900001664", reason: "Agama wajib diisi." },
    ]);
  });

  it("skips the row of a removed student with an empty Agama as one to correct, as today", () => {
    const rows = read(TITLES, row("9900001660", { 13: "" }));
    const found = new Map([
      ["9900001660", registered("9900001660", { removed: true })],
    ]);

    const sorted = sortRegistered(rows, found, context.today);

    expect(sorted.registered).toEqual([]);
    expect(sorted.skipped).toEqual([
      { row: 2, nim: "9900001660", reason: "Agama wajib diisi." },
    ]);
  });
});

describe("skipUsedEmails", () => {
  const IN_USE = "Email sudah dipakai akun lain.";

  function withEmail(nim: string, email: string): string {
    return `${row(nim)},${email}`;
  }

  it("skips a row whose address an account holds, with the rows to correct", () => {
    const rows = read(
      `${TITLES},email`,
      withEmail("9900001631", "dipakai.uji@kampus.example"),
      row("12"),
      withEmail("9900001632", "bebas.uji@kampus.example"),
    );

    const checked = skipUsedEmails(
      rows,
      new Set(["dipakai.uji@kampus.example"]),
    );

    expect(checked.ready.map(({ student }) => student.nim)).toEqual([
      "9900001632",
    ]);
    expect(checked.skipped).toEqual([
      { row: 2, nim: "9900001631", reason: IN_USE },
      { row: 3, nim: "12", reason: "NIM harus 10 digit angka." },
    ]);
    expect(checked.registered).toEqual([]);
  });

  it("keeps the first row of an address that is in the file twice, and skips the later ones", () => {
    const rows = read(
      `${TITLES},email`,
      withEmail("9900001633", "kembar.uji@kampus.example"),
      withEmail("9900001634", "Kembar.Uji@kampus.example"),
      withEmail("9900001635", "kembar.uji@kampus.example"),
    );

    const checked = skipUsedEmails(rows, new Set());

    expect(checked.ready.map(({ student }) => student.nim)).toEqual([
      "9900001633",
    ]);
    expect(checked.skipped).toEqual([
      { row: 3, nim: "9900001634", reason: IN_USE },
      { row: 4, nim: "9900001635", reason: IN_USE },
    ]);
  });

  it("skips the row of a registered student whose new address another account holds", () => {
    const rows = read(
      `${TITLES},email`,
      withEmail("9900001641", "dipakai.uji@kampus.example"),
      withEmail("9900001642", "bebas.uji@kampus.example"),
    );
    const sorted = sortRegistered(
      rows,
      new Map([
        ["9900001641", registered("9900001641")],
        ["9900001642", registered("9900001642")],
      ]),
      context.today,
    );

    const checked = skipUsedEmails(
      sorted,
      new Set(["dipakai.uji@kampus.example"]),
    );

    expect(checked.updated.map(({ student }) => student.nim)).toEqual([
      "9900001642",
    ]);
    expect(checked.skipped).toEqual([
      { row: 2, nim: "9900001641", reason: IN_USE },
    ]);
  });

  it("keeps an address for the first row that has it, new student or registered", () => {
    const email = "kembar.uji@kampus.example";
    const rows = read(
      `${TITLES},email`,
      withEmail("9900001643", email),
      withEmail("9900001644", email),
    );
    const sorted = sortRegistered(
      rows,
      new Map([["9900001643", registered("9900001643")]]),
      context.today,
    );

    const checked = skipUsedEmails(sorted, new Set());

    expect(checked.updated.map(({ student }) => student.nim)).toEqual([
      "9900001643",
    ]);
    expect(checked.ready).toEqual([]);
    expect(checked.skipped).toEqual([
      { row: 3, nim: "9900001644", reason: IN_USE },
    ]);
  });

  it("never skips a row with no address", () => {
    const rows = read(TITLES, row("9900001636"), row("9900001637"));

    expect(skipUsedEmails(rows, new Set())).toEqual(rows);
  });
});
