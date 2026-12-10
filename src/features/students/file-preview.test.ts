// Sample NIMs of this file: 9900000600 to 9900000699.
import { describe, expect, it } from "vitest";
import { previewOf } from "./file-preview";
import type { FileRows } from "./student-file";
import type { StudentInput } from "./student-input";
import type { RegisteredStudent, StudentUpdate } from "./student-update";

const programs = [{ id: 3, name: "Prodi Uji Satu" }];

function student(nim: string): StudentInput {
  return {
    nim,
    name: "Pratinjau Uji",
    email: null,
    studyProgramId: 3,
    entryPath: "regular",
    sex: "male",
    religion: "islam",
    birthDate: "2005-08-17",
    birthPlace: "Kota Contoh",
    cohortYear: 2026,
    className: null,
    province: null,
    originAgency: null,
    status: "active",
    semester: 1,
    stage: 1,
    isAffirmation: false,
    isSeedling: false,
    isInternational: false,
    isBlended: false,
  };
}

function rows(ready: number, skipped: number): FileRows {
  return {
    ready: Array.from({ length: ready }, (_, index) => ({
      row: index + 2,
      student: student(String(9900000600 + index)),
    })),
    skipped: Array.from({ length: skipped }, (_, index) => ({
      row: ready + index + 2,
      nim: "",
      reason: "NIM harus 10 digit angka.",
    })),
    registered: [],
    updated: [],
    unchanged: [],
    incomplete: [],
    repeated: 2,
  };
}

describe("previewOf", () => {
  it("shows a row in the words of the screen, in the order of the template", () => {
    const filled: StudentInput = {
      ...student("9900000601"),
      email: "pratinjau.uji@kampus.example",
      entryPath: "transfer",
      sex: "female",
      religion: "confucian",
      birthDate: "2004-01-31",
      birthPlace: "Kabupaten Contoh",
      className: "1-01",
      province: "Riau",
      originAgency: "Direktorat Jenderal Pajak",
      status: "on_leave",
      semester: 6,
      stage: 3,
      isSeedling: true,
    };
    const file = {
      ready: [
        { row: 2, student: student("9900000600") },
        { row: 3, student: filled },
      ],
      skipped: [],
      registered: [],
      updated: [],
      unchanged: [],
      incomplete: [],
      repeated: 0,
    };

    expect(previewOf(file, programs).firstRows).toEqual([
      [
        "9900000600",
        "Pratinjau Uji",
        "Prodi Uji Satu",
        "Reguler",
        "L",
        "2026",
        "",
        "-",
        "-",
        "-",
        "-",
        "-",
        "Aktif",
        "-",
        "Islam",
        "08/17/2005",
        "Kota Contoh",
        "Semester 1",
        "Penanaman",
      ],
      [
        "9900000601",
        "Pratinjau Uji",
        "Prodi Uji Satu",
        "Alih program",
        "P",
        "2026",
        "1-01",
        "Riau",
        "Direktorat Jenderal Pajak",
        "-",
        "ya",
        "-",
        "Cuti",
        "pratinjau.uji@kampus.example",
        "Konghucu",
        "01/31/2004",
        "Kabupaten Contoh",
        "Semester 6",
        "Pengembangan",
      ],
    ]);
  });

  it("counts every row, and shows the first 6 ready and the first 30 skipped", () => {
    const preview = previewOf(rows(8, 31), programs);

    expect(preview).toMatchObject({
      ready: 8,
      broken: 31,
      registered: 0,
      repeated: 2,
    });
    expect(preview.firstRows.map((cells) => cells[0])).toEqual([
      "9900000600",
      "9900000601",
      "9900000602",
      "9900000603",
      "9900000604",
      "9900000605",
    ]);
    expect(preview.firstSkipped).toHaveLength(30);
    expect(preview.firstSkipped[0]?.row).toBe(10);
  });

  it("shows the rows to correct before the rows whose NIM is registered", () => {
    const file = rows(1, 29);
    const registered = [1, 40, 41].map((row) => ({
      row,
      nim: "9900000699",
      reason: "NIM sudah terdaftar.",
    }));

    const preview = previewOf({ ...file, registered }, programs);

    expect(preview).toMatchObject({ broken: 29, registered: 3 });
    expect(preview.firstSkipped).toHaveLength(30);
    expect(preview.firstSkipped.slice(0, 29)).toEqual(file.skipped);
    expect(preview.firstSkipped[29]).toEqual(registered[0]);
  });

  it("counts the rows to update and those already the same, and shows what each update changes", () => {
    const updated = [2, 3].map((row) => ({
      row,
      student: registered(String(9900000640 + row), `Terdaftar Uji ${row}`),
      update: {
        fields: {
          religion: "hindu",
          birthDate: "2004-01-31",
          className: "1-01",
        },
        email: row === 2 ? "terdaftar.uji@kampus.example" : null,
      } satisfies StudentUpdate,
    }));
    const unchanged = [
      { row: 4, nim: "9900000644", reason: "Datanya sudah sama." },
    ];

    const preview = previewOf({ ...rows(1, 0), updated, unchanged }, programs);

    expect(preview).toMatchObject({
      ready: 1,
      updated: 2,
      unchanged: 1,
      firstSkipped: unchanged,
    });
    expect(preview.firstUpdated).toEqual([
      {
        row: 2,
        nim: "9900000642",
        name: "Terdaftar Uji 2",
        changes:
          "Agama: Hindu; Tanggal lahir: 01/31/2004; Kelas: 1-01; Email: terdaftar.uji@kampus.example",
      },
      {
        row: 3,
        nim: "9900000643",
        name: "Terdaftar Uji 3",
        changes: "Agama: Hindu; Tanggal lahir: 01/31/2004; Kelas: 1-01",
      },
    ]);
  });

  it("names every field an update may change", () => {
    const update: StudentUpdate = {
      fields: {
        birthPlace: "Kota Contoh",
        province: "Riau",
        originAgency: "Direktorat Jenderal Pajak",
        status: "inactive",
        semester: 4,
        stage: 2,
        semesterInStage: 2,
        semesterSetOn: "2026-11-10",
      },
      email: null,
    };
    const file = {
      ...rows(0, 0),
      updated: [{ row: 2, student: registered("9900000650", "Uji"), update }],
    };

    expect(previewOf(file, programs).firstUpdated[0]?.changes).toBe(
      "Tempat lahir: Kota Contoh; Provinsi: Riau; Instansi asal: Direktorat Jenderal Pajak; Status: Non Aktif; Semester: Semester 4; Tahapan: Penumbuhan",
    );
  });
});

function registered(nim: string, name: string): RegisteredStudent {
  return {
    id: `a5f0c8e2-0000-4000-8000-00${nim}`,
    nim,
    name,
    entryPath: "transfer",
    version: 1,
    removed: false,
    accountId: null,
    email: null,
    religion: null,
    birthDate: null,
    birthPlace: null,
    className: null,
    province: null,
    originAgency: null,
    status: "active",
    semester: 1,
    stage: 1,
    semesterInStage: 1,
  };
}
