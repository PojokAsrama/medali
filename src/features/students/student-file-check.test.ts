// Sample NIMs of this file: 9900000700 to 9900000799, and 9941000000 to
// 9941069999 for one file of many rows.
import { describe, expect, it } from "vitest";
import { ROLE_IDS, type RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { accounts, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { NOT_ALLOWED } from "./input-student";
import {
  checkStudentFile,
  previewStudentFile,
  type UploadedFile,
} from "./student-file-check";
import { FILE_COLUMNS } from "./student-file-columns";
import { cohortChoices, type InputContext } from "./student-input";
import { addTestActor, addTestProgram, addTestStudent } from "./test-records";

const inTestDatabase = withTestDatabase();

const ALLOWED: RoleId[] = ["head_of_unit", "upk_staff", "dorm_manager"];
const OTHERS = ROLE_IDS.filter((role) => !ALLOWED.includes(role));
const PROGRAM = "Prodi Uji Pratinjau";

/** A file of rows given as cells, in the order of the template. */
function fileOf(...rows: string[]): UploadedFile {
  const titles = FILE_COLUMNS.map((column) => column.title).join(",");
  const text = [titles, ...rows].join("\n");
  return { name: "uji.csv", bytes: new TextEncoder().encode(text) };
}

/** A valid row with a Kelas and an address, which may be empty. */
function rowWith(nim: string, className: string, email: string): string {
  return `${nim},Pratinjau Uji,${PROGRAM},Reguler,L,2026,${className},,,,,,,${email},Islam,08/17/2005,Kota Contoh,1,Penanaman`;
}

function csvFile(name: string, ...nims: string[]): UploadedFile {
  const titles = FILE_COLUMNS.map((column) => column.title).join(",");
  const rows = nims.map(
    (nim) =>
      `${nim},Pratinjau Uji,${PROGRAM},Reguler,L,2026,,,,,,,,,Islam,08/17/2005,Kota Contoh,1,Penanaman`,
  );
  const text = [titles, ...rows].join("\n");
  return { name, bytes: new TextEncoder().encode(text) };
}

async function contextWithProgram(db: Database): Promise<InputContext> {
  const id = await addTestProgram(db, PROGRAM);
  return {
    programs: [{ id, name: PROGRAM }],
    cohortYears: cohortChoices(2026),
    campusEnding: "@kampus.example",
    today: "2026-11-10",
  };
}

describe("previewStudentFile", () => {
  it.each(ALLOWED)("lets %s see what a file would do", async (role) => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const actor = await addTestActor(db, "Pegawai Uji", [role]);

      const preview = await previewStudentFile(
        db,
        actor,
        csvFile("uji.csv", "9900000701"),
        context,
      );

      expect(preview.ok && preview.value).toMatchObject({
        ready: 1,
        broken: 0,
        registered: 0,
      });
    });
  });

  it("refuses every role without the right", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const actor = await addTestActor(db, "Tanpa Hak Uji", OTHERS);

      const preview = await previewStudentFile(
        db,
        actor,
        csvFile("uji.csv", "9900000702"),
        context,
      );

      expect(preview).toEqual(NOT_ALLOWED);
    });
  });

  it("skips a NIM that a removed student has, and saves nothing", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const program = context.programs[0]?.id ?? 0;
      await addTestStudent(db, program, { nim: "9900000703", name: "Induk" });
      await addTestStudent(db, program, {
        nim: "9900000704",
        name: "Dihapus Uji",
        deletedAt: new Date(),
        deletedBy: actor.id,
      });
      const before = await db.$count(students);

      const preview = await previewStudentFile(
        db,
        actor,
        csvFile("uji.csv", "9900000703", "9900000704", "9900000705"),
        context,
      );

      expect(preview.ok && preview.value).toMatchObject({
        ready: 1,
        broken: 0,
        registered: 1,
        firstSkipped: [
          { row: 3, nim: "9900000704", reason: "NIM sudah terdaftar." },
        ],
      });
      expect(await db.$count(students)).toBe(before);
    });
  });

  it("refuses a file that is not CSV, before it is read", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);

      const preview = await previewStudentFile(
        db,
        actor,
        csvFile("uji.xlsx", "9900000706"),
        context,
      );

      expect(preview).toEqual({
        ok: false,
        error:
          "Berkas harus berformat CSV. Simpan berkas sebagai CSV sesuai templat, lalu unggah lagi.",
      });
    });
  });
});

describe("checkStudentFile, for a file of many short rows", () => {
  it("checks a file of 70.000 rows of only a NIM, under 1 MB", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const nims = Array.from({ length: 70_000 }, (_, index) =>
        String(9941000000 + index),
      );
      const file = fileOf(...nims);
      expect(file.bytes.length).toBeLessThan(1024 * 1024);

      const checked = await checkStudentFile(db, file, context);

      expect(checked.ok).toBe(true);
    });
  }, 60_000);
});

describe("checkStudentFile, for the rows of registered students", () => {
  it("finds what each row changes, with or without an account, and skips the rows with nothing new", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const withAccount = await addTestStudent(db, program, {
        nim: "9900000711",
        name: "Berakun Uji",
      });
      await db
        .insert(accounts)
        .values({ name: "Berakun Uji", studentId: withAccount });
      await addTestStudent(db, program, {
        nim: "9900000712",
        name: "Tanpa Akun Uji",
        religion: "islam",
        birthDate: "2005-08-17",
        birthPlace: "Kota Contoh",
      });
      await addTestStudent(db, program, {
        nim: "9900000713",
        name: "Lengkap Uji",
        religion: "islam",
        birthDate: "2005-08-17",
        birthPlace: "Kota Contoh",
        className: "1-01",
      });

      const rows = await checkStudentFile(
        db,
        fileOf(
          rowWith("9900000711", "", "berakun.uji@kampus.example"),
          rowWith("9900000712", "", "tanpaakun.uji@kampus.example"),
          rowWith("9900000713", "", ""),
        ),
        context,
      );

      expect(rows.ok && rows.value.ready).toEqual([]);
      expect(
        rows.ok &&
          rows.value.updated.map(({ row, student, update }) => ({
            row,
            nim: student.nim,
            hasAccount: student.accountId !== null,
            update,
          })),
      ).toEqual([
        {
          row: 2,
          nim: "9900000711",
          hasAccount: true,
          update: {
            fields: {
              religion: "islam",
              birthDate: "2005-08-17",
              birthPlace: "Kota Contoh",
            },
            email: "berakun.uji@kampus.example",
          },
        },
        {
          row: 3,
          nim: "9900000712",
          hasAccount: false,
          update: { fields: {}, email: "tanpaakun.uji@kampus.example" },
        },
      ]);
      expect(rows.ok && rows.value.unchanged).toEqual([
        { row: 4, nim: "9900000713", reason: "Datanya sudah sama." },
      ]);
    });
  });

  it("skips a row whose address another user holds or is not on the campus domain", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      await addTestStudent(db, program, { nim: "9900000721", name: "Satu" });
      await addTestStudent(db, program, { nim: "9900000722", name: "Dua" });
      await db
        .insert(accounts)
        .values({ name: "Pegawai Lain", email: "dipakai.uji@kampus.example" });

      const rows = await checkStudentFile(
        db,
        fileOf(
          rowWith("9900000721", "1-01", "dipakai.uji@kampus.example"),
          rowWith("9900000722", "1-01", "luar.uji@contoh.example"),
        ),
        context,
      );

      expect(rows.ok && rows.value.updated).toEqual([]);
      expect(rows.ok && rows.value.skipped).toEqual([
        { row: 2, nim: "9900000721", reason: "Email sudah dipakai akun lain." },
        { row: 3, nim: "9900000722", reason: "Gunakan alamat email kampus." },
      ]);
    });
  });
});
