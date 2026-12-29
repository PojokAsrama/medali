import { describe, expect, it } from "vitest";
import {
  askBeforeReplacing,
  checkGroupFile,
  type FileFacts,
  type FileStudent,
  fileNims,
  type GroupLine,
  groupFilePreviewOf,
  MIXED_GROUP,
  notPlaceableStudent,
  notWaitingStudent,
  numberFileGroups,
  REPEATED_NIM,
  readGroupFile,
  UNKNOWN_NIM,
} from "./group-file";
import { NAME_MISSING, NAME_TAKEN, NAME_TOO_LONG } from "./group-name";

function student(
  nim: string,
  studyProgramId = 1,
  entryPath: FileStudent["entryPath"] = "regular",
): FileStudent {
  return { id: `id-${nim}`, nim, studyProgramId, entryPath };
}

const WAITING = [
  student("1001"),
  student("1002"),
  student("1003"),
  student("2001", 2),
  student("3001", 1, "transfer"),
  // Of an older angkatan in the same Tahapan.
  student("4001"),
];

const FACTS: FileFacts = {
  stage: 1,
  allowed: WAITING,
  knownNims: new Set([...WAITING.map((one) => one.nim), "9001"]),
  takenNames: ["UJI-2046-01", "Kelompok Lama"],
};

function line(row: number, nim: string, name: string): GroupLine {
  return { row, nim, name };
}

describe("readGroupFile", () => {
  it("reads the NIM and Nama Kelompok of each filled row", () => {
    const read = readGroupFile(
      "NIM,Nama Kelompok\n1001,Kelompok A\n\n1002, Kelompok B \n",
    );

    expect(read).toEqual({
      ok: true,
      value: [line(2, "1001", "Kelompok A"), line(4, "1002", "Kelompok B")],
    });
  });

  it("follows the titles of the columns in any order", () => {
    const read = readGroupFile("nama kelompok;nim\nKelompok A;1001\n");

    expect(read).toEqual({ ok: true, value: [line(2, "1001", "Kelompok A")] });
  });

  it("reads a file without titles in the order of the template", () => {
    expect(readGroupFile("1001,Kelompok A\n")).toEqual({
      ok: true,
      value: [line(1, "1001", "Kelompok A")],
    });
  });

  it("refuses a file that misses a column", () => {
    const read = readGroupFile("NIM,Kelas\n1001,1-01\n");

    expect(read.ok).toBe(false);
  });

  it("reads a file of more than 1.000 rows, with no limit on their number", () => {
    const rows = Array.from(
      { length: 5000 },
      (_, index) => `${1000 + index},Kelompok A`,
    );
    const read = readGroupFile(["NIM,Nama Kelompok", ...rows].join("\n"));

    expect(read.ok && read.value).toHaveLength(5000);
  });
});

describe("fileNims", () => {
  it("gives each NIM once, without the empty ones", () => {
    const lines = [
      line(1, "1001", "A"),
      line(2, "1001", "B"),
      line(3, "", "C"),
    ];

    expect(fileNims(lines)).toEqual(["1001"]);
  });
});

describe("checkGroupFile", () => {
  it("checks as many rows as fit in 1 MB in well under a second", () => {
    const nims = Array.from({ length: 75_000 }, (_, index) =>
      String(9_900_000_000 + index),
    );
    const allowed = nims.map((nim) => student(nim));
    const facts: FileFacts = {
      ...FACTS,
      allowed,
      knownNims: new Set(nims),
    };
    const lines = nims.map((nim, index) => line(index + 2, nim, "K"));

    const started = performance.now();
    const checked = checkGroupFile(lines, facts);

    expect(performance.now() - started).toBeLessThan(1000);
    expect(checked.groups[0]?.studentIds).toHaveLength(75_000);
  });

  it("makes one group per Nama Kelompok with its members, in the file's order", () => {
    const checked = checkGroupFile(
      [
        line(2, "1001", "Kelompok B"),
        line(3, "1002", "Kelompok A"),
        line(4, "1003", "kelompok b "),
        line(5, "2001", "Kelompok C"),
      ],
      FACTS,
    );

    expect(checked.skipped).toEqual([]);
    expect(checked.groups).toEqual([
      {
        name: "Kelompok B",
        studyProgramId: 1,
        entryPath: "regular",
        studentIds: ["id-1001", "id-1003"],
      },
      {
        name: "Kelompok A",
        studyProgramId: 1,
        entryPath: "regular",
        studentIds: ["id-1002"],
      },
      {
        name: "Kelompok C",
        studyProgramId: 2,
        entryPath: "regular",
        studentIds: ["id-2001"],
      },
    ]);
  });

  it("counts the waiting students of the Tahapan that the file leaves out", () => {
    const checked = checkGroupFile([line(2, "1001", "Kelompok A")], FACTS);

    expect(checked.notInFile).toBe(5);
  });

  it("counts for a regrouping only the members it forms anew, and says who may be placed", () => {
    const regrouped = WAITING.slice(0, 2);
    const facts = { ...FACTS, regrouped };

    const checked = checkGroupFile(
      [line(2, "1001", "Kelompok A"), line(3, "9001", "Kelompok A")],
      facts,
    );

    expect(checked.notInFile).toBe(1);
    expect(checked.skipped).toEqual([
      { row: 3, nim: "9001", reason: notPlaceableStudent(1) },
    ]);
  });

  it("skips a NIM that is not in the data, and keeps the other rows", () => {
    const checked = checkGroupFile(
      [line(2, "1001", "Kelompok A"), line(3, "7777", "Kelompok A")],
      FACTS,
    );

    expect(checked.skipped).toEqual([
      { row: 3, nim: "7777", reason: UNKNOWN_NIM },
    ]);
    expect(checked.groups[0]?.studentIds).toEqual(["id-1001"]);
  });

  it("skips a student who does not wait for a group in this Tahapan", () => {
    const checked = checkGroupFile([line(2, "9001", "Kelompok A")], FACTS);

    expect(checked.skipped).toEqual([
      { row: 2, nim: "9001", reason: notWaitingStudent(1) },
    ]);
    expect(checked.groups).toEqual([]);
  });

  it("skips every row of a NIM that appears twice", () => {
    const checked = checkGroupFile(
      [
        line(2, "1001", "Kelompok A"),
        line(3, "1002", "Kelompok A"),
        line(4, "1001", "Kelompok B"),
      ],
      FACTS,
    );

    expect(checked.skipped).toEqual([
      { row: 2, nim: "1001", reason: REPEATED_NIM },
      { row: 4, nim: "1001", reason: REPEATED_NIM },
    ]);
    expect(checked.groups.map((group) => group.name)).toEqual(["Kelompok A"]);
    expect(checked.notInFile).toBe(5);
  });

  it("skips a row whose Nama Kelompok is empty or longer than 40 characters", () => {
    const longest = "K".repeat(40);
    const checked = checkGroupFile(
      [
        line(2, "1001", ""),
        line(3, "1002", `${longest}X`),
        line(4, "1003", longest),
      ],
      FACTS,
    );

    expect(checked.skipped).toEqual([
      { row: 2, nim: "1001", reason: NAME_MISSING },
      { row: 3, nim: "1002", reason: NAME_TOO_LONG },
    ]);
    expect(checked.groups.map((group) => group.name)).toEqual([longest]);
  });

  it("skips every row of a group that holds more than one program studi or jalur", () => {
    const checked = checkGroupFile(
      [
        line(2, "1001", "Campur Prodi"),
        line(3, "2001", "Campur Prodi"),
        line(4, "1002", "Campur Jalur"),
        line(5, "3001", "Campur Jalur"),
      ],
      FACTS,
    );

    expect(checked.skipped).toEqual([
      { row: 2, nim: "1001", reason: MIXED_GROUP },
      { row: 3, nim: "2001", reason: MIXED_GROUP },
      { row: 4, nim: "1002", reason: MIXED_GROUP },
      { row: 5, nim: "3001", reason: MIXED_GROUP },
    ]);
    expect(MIXED_GROUP).toBe("Kelompok berisi prodi/jalur berbeda.");
    expect(checked.groups).toEqual([]);
  });

  it("keeps a group of students of different angkatan of the Tahapan", () => {
    const checked = checkGroupFile(
      [line(2, "1003", "Campur Angkatan"), line(3, "4001", "Campur Angkatan")],
      FACTS,
    );

    expect(checked.skipped).toEqual([]);
    expect(checked.groups).toEqual([
      {
        name: "Campur Angkatan",
        studyProgramId: 1,
        entryPath: "regular",
        studentIds: ["id-1003", "id-4001"],
      },
    ]);
  });

  it("skips every row of a group named as a group in force of the Tahapan", () => {
    const checked = checkGroupFile(
      [line(2, "1001", "kelompok lama"), line(3, "1002", "Kelompok Lama")],
      FACTS,
    );

    expect(checked.skipped.map((one) => one.reason)).toEqual([
      NAME_TAKEN,
      NAME_TAKEN,
    ]);
    expect(checked.groups).toEqual([]);
  });

  it("gives the skipped rows by their place in the file", () => {
    const checked = checkGroupFile(
      [
        line(2, "1001", "Campur"),
        line(3, "7777", "Kelompok A"),
        line(4, "2001", "Campur"),
      ],
      FACTS,
    );

    expect(checked.skipped.map((one) => one.row)).toEqual([2, 3, 4]);
  });
});

describe("groupFilePreviewOf", () => {
  it("counts the groups, the members, the students left out, and gives each skipped row", () => {
    const checked = checkGroupFile(
      [
        line(2, "1001", "Kelompok A"),
        line(3, "1002", "Kelompok A"),
        line(4, "2001", "Kelompok B"),
        line(5, "7777", "Kelompok B"),
      ],
      FACTS,
    );

    expect(groupFilePreviewOf(checked)).toEqual({
      groups: 2,
      members: 3,
      notInFile: 3,
      skipped: 1,
      firstSkipped: [{ row: 5, nim: "7777", reason: UNKNOWN_NIM }],
    });
  });

  it("gives only the first 30 skipped rows, and counts them all", () => {
    const lines = Array.from({ length: 35 }, (_, place) =>
      line(place + 2, `77${place}`, "Kelompok A"),
    );

    const preview = groupFilePreviewOf(checkGroupFile(lines, FACTS));

    expect(preview.skipped).toBe(35);
    expect(preview.firstSkipped).toHaveLength(30);
    expect(preview.firstSkipped[0]?.row).toBe(2);
  });
});

describe("askBeforeReplacing", () => {
  it("asks nothing for an angkatan without a penetapan", () => {
    expect(askBeforeReplacing(null)).toBeNull();
  });

  it("says the draft and its mentors are replaced", () => {
    expect(askBeforeReplacing("draft")).toBe(
      "Ganti draf dengan isi berkas ini? Susunan dan pengasuh pada draf akan diganti.",
    );
    expect(askBeforeReplacing("cancelled")).toBe(askBeforeReplacing("draft"));
  });

  it("says a draft submitted to Kepala UPK goes back to draft", () => {
    expect(askBeforeReplacing("submitted")).toContain(
      "Draf yang sudah diajukan ke Kepala UPK kembali menjadi draf",
    );
  });
});

describe("numberFileGroups", () => {
  it("numbers the groups from 1 within each program studi and jalur, in the file's order", () => {
    const group = (
      name: string,
      studyProgramId: number,
      entryPath: "regular" | "transfer" = "regular",
    ) => ({ name, studyProgramId, entryPath, studentIds: [] });

    const numbered = numberFileGroups([
      group("A", 1),
      group("B", 2),
      group("C", 1),
      group("D", 1, "transfer"),
    ]);

    expect(numbered.map(({ name, number }) => [name, number])).toEqual([
      ["A", 1],
      ["B", 1],
      ["C", 2],
      ["D", 1],
    ]);
  });
});
