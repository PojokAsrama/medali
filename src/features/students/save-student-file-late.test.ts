// Sample Tahun akademik of this file: 7721 to 7721.
// Sample NIMs of this file: 9900000900 to 9900000999.
import { eq, inArray } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { moveStudentsOn } from "@/academic-periods/move-students-on";
import {
  academicPeriods,
  accounts,
  studentBatches,
  studentBatchFiles,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { savedMessage, saveStudentFile } from "./save-student-file";
import type { FileRows } from "./student-file";
import { checkStudentFile } from "./student-file-check";
import {
  cohortChoices,
  type InputContext,
  type StudentInput,
} from "./student-input";
import type { RegisteredStudent } from "./student-update";
import { addTestActor, addTestProgram, addTestStudent } from "./test-records";

// The check of the file is replaced here by one that still finds a NIM
// free, as it was a moment before another person registered it.
vi.mock("./student-file-check", () => ({ checkStudentFile: vi.fn() }));

const inTestDatabase = withTestDatabase();

/** The check is replaced, so only the name and the bytes to keep matter. */
const FILE = {
  name: "uji.csv",
  bytes: new TextEncoder().encode("nim,nama\n9900000901,Simpan Uji Telat\n"),
};

function contextWith(program: number): InputContext {
  return {
    programs: [{ id: program, name: "Prodi Uji Telat" }],
    cohortYears: cohortChoices(2026),
    campusEnding: "@kampus.example",
    today: "2026-11-10",
  };
}

function student(nim: string, studyProgramId: number): StudentInput {
  return {
    nim,
    name: "Simpan Uji Telat",
    email: null,
    studyProgramId,
    entryPath: "regular",
    sex: "female",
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

describe("saveStudentFile, when a NIM is taken between the check and the save", () => {
  it("saves the other rows, lists that row as registered, and leaves its student alone", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Telat");
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      await addTestStudent(db, program, { nim: "9900000902", name: "Induk" });
      const accountsBefore = await db.$count(accounts);
      const checked: FileRows = {
        ready: [
          { row: 2, student: student("9900000901", program) },
          { row: 3, student: student("9900000902", program) },
          { row: 5, student: student("9900000903", program) },
        ],
        skipped: [{ row: 4, nim: "12", reason: "NIM harus 10 digit angka." }],
        registered: [],
        updated: [],
        unchanged: [],
        incomplete: [],
        repeated: 0,
      };
      vi.mocked(checkStudentFile).mockResolvedValue({
        ok: true,
        value: checked,
      });

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        FILE,
        contextWith(program),
      );

      expect(saved.ok && saved.value).toMatchObject({
        saved: 2,
        preview: {
          ready: 2,
          broken: 1,
          registered: 1,
          firstSkipped: [
            { row: 4, nim: "12", reason: "NIM harus 10 digit angka." },
            { row: 3, nim: "9900000902", reason: "NIM sudah terdaftar." },
          ],
        },
      });
      const kept = await db
        .select({ name: students.name, inputSource: students.inputSource })
        .from(students)
        .where(eq(students.nim, "9900000902"));
      expect(kept).toEqual([{ name: "Induk", inputSource: null }]);
      expect(await db.$count(accounts)).toBe(accountsBefore + 2);
    });
  });
});

describe("saveStudentFile, when an address is taken between the check and the save", () => {
  it("saves no row and keeps no file, and says to upload the file again", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Telat");
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const email = "telat.uji@kampus.example";
      await db.insert(accounts).values({ name: "Pegawai Lain", email });
      const store = memoryStore();
      vi.mocked(checkStudentFile).mockResolvedValue({
        ok: true,
        value: {
          ready: [
            { row: 2, student: student("9900000921", program) },
            { row: 3, student: { ...student("9900000922", program), email } },
          ],
          skipped: [],
          registered: [],
          updated: [],
          unchanged: [],
          incomplete: [],
          repeated: 0,
        },
      });

      const saved = await saveStudentFile(
        db,
        store,
        actor,
        FILE,
        contextWith(program),
      );

      expect(saved).toEqual({
        ok: false,
        error:
          "Sebuah email di berkas baru saja dipakai akun lain, sehingga tidak ada baris yang disimpan. Unggah berkas lagi.",
      });
      const kept = await db
        .select({ nim: students.nim })
        .from(students)
        .where(inArray(students.nim, ["9900000921", "9900000922"]));
      expect(kept).toEqual([]);
      expect(store.files.size).toBe(0);
      expect(await db.$count(studentBatches)).toBe(0);
    });
  });
});

describe("saveStudentFile, when Simpan is pressed twice quickly", () => {
  it("keeps the rows and the file once: the second press finds nothing to save and keeps no file", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Telat");
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const store = memoryStore();
      // Both presses passed the check before either had saved.
      vi.mocked(checkStudentFile).mockResolvedValue({
        ok: true,
        value: {
          ready: [
            { row: 2, student: student("9900000911", program) },
            { row: 3, student: student("9900000912", program) },
          ],
          skipped: [],
          registered: [],
          updated: [],
          unchanged: [],
          incomplete: [],
          repeated: 0,
        },
      });
      const context = contextWith(program);

      const first = await saveStudentFile(db, store, actor, FILE, context);
      const second = await saveStudentFile(db, store, actor, FILE, context);

      expect(first.ok && first.value.saved).toBe(2);
      expect(second).toEqual({
        ok: false,
        error:
          "Tidak ada baris yang bisa disimpan. Periksa berkas, lalu unggah lagi.",
      });
      expect(store.files.size).toBe(1);
      expect(await db.$count(studentBatches)).toBe(1);
      expect(await db.$count(studentBatchFiles)).toBe(1);
      const saved = await db
        .select({ nim: students.nim })
        .from(students)
        .where(inArray(students.nim, ["9900000911", "9900000912"]));
      expect(saved.length).toBe(2);
    });
  });
});

/** A registered student as the check found them, at `version`. */
function registered(
  id: string,
  nim: string,
  version: number,
): RegisteredStudent {
  return {
    id,
    nim,
    name: "Simpan Uji Telat",
    entryPath: "regular",
    version,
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

describe("saveStudentFile, when a registered student is changed between the check and the save", () => {
  it("saves the other rows, skips that row with why, and leaves that student as the other change left them", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Telat");
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const changed = await addTestStudent(db, program, {
        nim: "9900000931",
        name: "Diubah Uji",
        className: "7-07",
        version: 2,
      });
      const kept = await addTestStudent(db, program, {
        nim: "9900000932",
        name: "Tetap Uji",
      });
      const update = { fields: { className: "1-01" }, email: null };
      vi.mocked(checkStudentFile).mockResolvedValue({
        ok: true,
        value: {
          ready: [{ row: 4, student: student("9900000933", program) }],
          skipped: [],
          registered: [],
          updated: [
            {
              row: 2,
              student: registered(changed, "9900000931", 1),
              update,
            },
            { row: 3, student: registered(kept, "9900000932", 1), update },
          ],
          unchanged: [],
          incomplete: [],
          repeated: 0,
        },
      });

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        FILE,
        contextWith(program),
      );

      expect(saved.ok && saved.value).toMatchObject({
        saved: 1,
        updated: 1,
        preview: {
          firstSkipped: [
            {
              row: 2,
              nim: "9900000931",
              reason:
                "Data mahasiswa ini baru saja diubah orang lain. Unggah berkas lagi untuk baris ini.",
            },
          ],
        },
      });
      expect(saved.ok && savedMessage(FILE.name, saved.value)).toBe(
        "2 baris dari uji.csv tersimpan: 1 mahasiswa ditambahkan, 1 diperbarui. 1 baris dilewati.",
      );
      const classes = await db
        .select({
          nim: students.nim,
          className: students.className,
          version: students.version,
        })
        .from(students)
        .where(inArray(students.nim, ["9900000931", "9900000932"]))
        .orderBy(students.nim);
      expect(classes).toEqual([
        { nim: "9900000931", className: "7-07", version: 2 },
        { nim: "9900000932", className: "1-01", version: 2 },
      ]);
    });
  });

  it("skips a row of a student who moved on to a new period between the check and the save", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Telat");
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const movedId = await addTestStudent(db, program, {
        nim: "9900000941",
        name: "Naik Uji",
        semesterSetOn: "2026-09-01",
      });
      vi.mocked(checkStudentFile).mockResolvedValue({
        ok: true,
        value: {
          ready: [],
          skipped: [],
          registered: [],
          updated: [
            {
              row: 2,
              student: registered(movedId, "9900000941", 1),
              update: { fields: { className: "1-01" }, email: null },
            },
          ],
          unchanged: [],
          incomplete: [],
          repeated: 0,
        },
      });
      await db.insert(academicPeriods).values({
        startYear: 7721,
        term: "odd",
        startsOn: "7721-08-01",
        endsOn: "7722-01-31",
      });

      await moveStudentsOn(db, "7721-08-01");
      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        FILE,
        contextWith(program),
      );

      expect(saved.ok && saved.value).toMatchObject({
        updated: 0,
        preview: {
          firstSkipped: [
            {
              row: 2,
              nim: "9900000941",
              reason:
                "Data mahasiswa ini baru saja diubah orang lain. Unggah berkas lagi untuk baris ini.",
            },
          ],
        },
      });
      const [kept] = await db
        .select({
          className: students.className,
          semester: students.semester,
          version: students.version,
        })
        .from(students)
        .where(eq(students.id, movedId));
      expect(kept).toEqual({ className: null, semester: 2, version: 2 });
    });
  });

  it("says which rows were skipped and why when every row to save was changed meanwhile", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Telat");
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const changed = await addTestStudent(db, program, {
        nim: "9900000941",
        name: "Diubah Uji",
        version: 2,
      });
      vi.mocked(checkStudentFile).mockResolvedValue({
        ok: true,
        value: {
          ready: [],
          skipped: [],
          registered: [],
          updated: [
            {
              row: 2,
              student: registered(changed, "9900000941", 1),
              update: { fields: { className: "1-01" }, email: null },
            },
          ],
          unchanged: [],
          incomplete: [],
          repeated: 0,
        },
      });

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        FILE,
        contextWith(program),
      );

      expect(saved.ok && saved.value).toMatchObject({
        saved: 0,
        updated: 0,
        preview: {
          firstSkipped: [
            {
              row: 2,
              nim: "9900000941",
              reason:
                "Data mahasiswa ini baru saja diubah orang lain. Unggah berkas lagi untuk baris ini.",
            },
          ],
        },
      });
    });
  });
});
