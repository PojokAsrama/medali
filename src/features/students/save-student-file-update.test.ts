// Sample NIMs of this file: 9900004100 to 9900004199, and 9942000000 to
// 9942002999 for one large file.
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  accountRoles,
  accounts,
  emailChanges,
  mentorGroupMembers,
  mentorGroups,
  roleChanges,
  sessions,
  studentBatches,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { savedMessage, saveStudentFile } from "./save-student-file";
import type { UploadedFile } from "./student-file-check";
import { FILE_COLUMNS } from "./student-file-columns";
import { cohortChoices, type InputContext } from "./student-input";
import {
  addTestActor,
  addTestMentorGroup,
  addTestProgram,
  addTestStudent,
} from "./test-records";

const inTestDatabase = withTestDatabase();

const PROGRAM = "Prodi Uji Lengkapi";

interface Row {
  nim: string;
  kelas?: string;
  provinsi?: string;
  instansi?: string;
  email?: string;
  agama?: string;
  tanggal?: string;
  tempat?: string;
  status?: string;
  /** Semester 1, Penanaman unless given. */
  semesterAndStage?: string;
}

/**
 * A file of rows for made-up students. Nama, Jalur, Jenis kelamin,
 * Angkatan and the ya/tidak columns differ from what the registered
 * students of this file have. Status is empty unless given.
 */
function csvFile(...rows: Row[]): UploadedFile {
  const titles = FILE_COLUMNS.map((column) => column.title).join(",");
  const lines = rows.map(
    (row) =>
      `${row.nim},Nama Di Berkas,${PROGRAM},Alih program,P,2025,${row.kelas ?? ""},${row.provinsi ?? ""},${row.instansi ?? ""},ya,ya,ya,${row.status ?? ""},${row.email ?? ""},${row.agama ?? "Hindu"},${row.tanggal ?? "08/17/2005"},${row.tempat ?? "Kota Contoh"},${row.semesterAndStage ?? "1,Penanaman"}`,
  );
  const text = [titles, ...lines].join("\n");
  return { name: "lengkapi.csv", bytes: new TextEncoder().encode(text) };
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

async function studentWithNim(db: Database, nim: string) {
  const [found] = await db.select().from(students).where(eq(students.nim, nim));
  if (!found) throw new Error("The student is not there.");
  return found;
}

async function accountOf(db: Database, studentId: string) {
  const [found] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.studentId, studentId));
  return found;
}

/** A registered student who has an account, with or without an address. */
async function addWithAccount(
  db: Database,
  program: number,
  nim: string,
  email: string | null,
): Promise<string> {
  const id = await addTestStudent(db, program, {
    nim,
    name: "Terdaftar Uji",
    entryPath: "transfer",
    sex: "male",
  });
  await db
    .insert(accounts)
    .values({ name: "Terdaftar Uji", studentId: id, email });
  return id;
}

describe("saveStudentFile, for the rows of registered students", () => {
  it("saves every row of a file that updates more than 1.000 students, with their addresses", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const nims = Array.from({ length: 3000 }, (_, index) =>
        String(9942000000 + index),
      );
      const first = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile(...nims.map((nim) => ({ nim }))),
        context,
      );
      expect(first.ok && first.value.saved).toBe(3000);

      const again = csvFile(
        ...nims.map((nim) => ({
          nim,
          kelas: "2-01",
          email: `${nim}@kampus.example`,
        })),
      );
      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        again,
        context,
      );

      expect(saved.ok && saved.value.updated).toBe(3000);
      const updated = await db
        .select({ nim: students.nim })
        .from(students)
        .innerJoin(accounts, eq(accounts.studentId, students.id))
        .where(
          and(
            inArray(students.nim, nims),
            eq(students.className, "2-01"),
            eq(accounts.email, sql`${students.nim} || '@kampus.example'`),
          ),
        );
      expect(updated).toHaveLength(3000);
    });
  }, 60_000);

  it("fills in and replaces their data, keeps their other columns, and adds the new students", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const filled = await addTestStudent(db, program, {
        nim: "9900004101",
        name: "Terdaftar Uji",
        entryPath: "transfer",
        sex: "male",
        religion: "islam",
        className: "9-99",
        province: "Riau",
      });
      const before = await studentWithNim(db, "9900004101");

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile(
          {
            nim: "9900004101",
            kelas: "1-02",
            instansi: "Direktorat Jenderal Pajak",
          },
          { nim: "9900004102" },
        ),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({ saved: 1, updated: 1 });
      expect(await studentWithNim(db, "9900004101")).toEqual({
        ...before,
        religion: "hindu",
        birthDate: "2005-08-17",
        birthPlace: "Kota Contoh",
        className: "1-02",
        originAgency: "Direktorat Jenderal Pajak",
        version: before.version + 1,
      });
      expect(await accountOf(db, filled)).toBeUndefined();
      expect(saved.ok && savedMessage("lengkapi.csv", saved.value)).toBe(
        "2 baris dari lengkapi.csv tersimpan: 1 mahasiswa ditambahkan, 1 diperbarui.",
      );
    });
  });

  it("puts the address on an account with none or another one, and logs each change", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const none = await addWithAccount(db, program, "9900004111", null);
      const other = await addWithAccount(
        db,
        program,
        "9900004112",
        "lama.uji@kampus.example",
      );

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile(
          { nim: "9900004111", email: "Satu.Uji@kampus.example" },
          { nim: "9900004112", email: "dua.uji@kampus.example" },
        ),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({ saved: 0, updated: 2 });
      expect((await accountOf(db, none))?.email).toBe(
        "satu.uji@kampus.example",
      );
      expect((await accountOf(db, other))?.email).toBe(
        "dua.uji@kampus.example",
      );
      const lines = await db
        .select({
          action: emailChanges.action,
          emailBefore: emailChanges.emailBefore,
          emailAfter: emailChanges.emailAfter,
          changedBy: emailChanges.changedBy,
        })
        .from(emailChanges)
        .orderBy(asc(emailChanges.emailAfter));
      expect(lines).toEqual([
        {
          action: "changed",
          emailBefore: "lama.uji@kampus.example",
          emailAfter: "dua.uji@kampus.example",
          changedBy: actor.id,
        },
        {
          action: "added",
          emailBefore: null,
          emailAfter: "satu.uji@kampus.example",
          changedBy: actor.id,
        },
      ]);
    });
  });

  it("gives a student with no account one, with the address and the student role", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const id = await addTestStudent(db, program, {
        nim: "9900004121",
        name: "Tanpa Akun Uji",
      });

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile({ nim: "9900004121", email: "tanpaakun.uji@kampus.example" }),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({ saved: 0, updated: 1 });
      const account = await accountOf(db, id);
      expect(account).toMatchObject({
        name: "Tanpa Akun Uji",
        email: "tanpaakun.uji@kampus.example",
      });
      const roles = await db
        .select({ role: accountRoles.role })
        .from(accountRoles)
        .where(eq(accountRoles.accountId, account?.id ?? ""));
      expect(roles).toEqual([{ role: "student" }]);
      const logged = await db
        .select({
          action: roleChanges.action,
          changedBy: roleChanges.changedBy,
        })
        .from(roleChanges)
        .where(eq(roleChanges.accountId, account?.id ?? ""));
      expect(logged).toEqual([{ action: "added", changedBy: actor.id }]);
      expect(await db.$count(emailChanges)).toBe(1);
    });
  });

  it("keeps what a student has where a cell is empty, and skips a row with nothing new", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const id = await addWithAccount(
        db,
        program,
        "9900004131",
        "tetap.uji@kampus.example",
      );
      await db
        .update(students)
        .set({
          religion: "hindu",
          birthDate: "2005-08-17",
          birthPlace: "Kota Contoh",
          className: "1-01",
          province: "Riau",
          originAgency: "Direktorat Jenderal Pajak",
        })
        .where(eq(students.id, id));
      const before = await studentWithNim(db, "9900004131");

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile({ nim: "9900004131" }, { nim: "9900004132" }),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({
        saved: 1,
        updated: 0,
        preview: {
          unchanged: 1,
          firstSkipped: [
            { row: 2, nim: "9900004131", reason: "Datanya sudah sama." },
          ],
        },
      });
      expect(await studentWithNim(db, "9900004131")).toEqual(before);
      expect((await accountOf(db, id))?.email).toBe("tetap.uji@kampus.example");
      expect(saved.ok && savedMessage("lengkapi.csv", saved.value)).toBe(
        "1 baris dari lengkapi.csv tersimpan: 1 mahasiswa ditambahkan, 0 diperbarui. 1 baris dilewati.",
      );
    });
  });

  it("refuses a file whose rows of registered students have nothing new", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      await addTestStudent(db, program, {
        nim: "9900004141",
        name: "Lengkap Uji",
        religion: "hindu",
        birthDate: "2005-08-17",
        birthPlace: "Kota Contoh",
      });

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile({ nim: "9900004141" }),
        context,
      );

      expect(saved).toEqual({
        ok: false,
        error:
          "Tidak ada baris yang bisa disimpan. Periksa berkas, lalu unggah lagi.",
      });
    });
  });

  it("saves nothing of a row whose address another user holds, and keeps the address for the first row that has it", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      await db
        .insert(accounts)
        .values({ name: "Pegawai Lain", email: "dipakai.uji@kampus.example" });
      const used = await addWithAccount(db, program, "9900004151", null);
      const first = await addWithAccount(db, program, "9900004152", null);
      const before = await studentWithNim(db, "9900004151");

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile(
          {
            nim: "9900004151",
            kelas: "1-01",
            email: "dipakai.uji@kampus.example",
          },
          { nim: "9900004152", email: "kembar.uji@kampus.example" },
          { nim: "9900004153", email: "kembar.uji@kampus.example" },
        ),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({
        saved: 0,
        updated: 1,
        preview: {
          broken: 2,
          firstSkipped: [
            {
              row: 2,
              nim: "9900004151",
              reason: "Email sudah dipakai akun lain.",
            },
            {
              row: 4,
              nim: "9900004153",
              reason: "Email sudah dipakai akun lain.",
            },
          ],
        },
      });
      expect(await studentWithNim(db, "9900004151")).toEqual(before);
      expect((await accountOf(db, used))?.email).toBeNull();
      expect((await accountOf(db, first))?.email).toBe(
        "kembar.uji@kampus.example",
      );
      const added = await db
        .select({ nim: students.nim })
        .from(students)
        .where(inArray(students.nim, ["9900004153"]));
      expect(added).toEqual([]);
    });
  });

  it("keeps no file and makes no batch when the file only updates students", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      await addTestStudent(db, program, { nim: "9900004161", name: "Uji" });
      const store = memoryStore();

      const saved = await saveStudentFile(
        db,
        store,
        actor,
        csvFile({ nim: "9900004161", kelas: "1-01" }),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({ saved: 0, updated: 1 });
      expect(store.files.size).toBe(0);
      expect(await db.$count(studentBatches)).toBe(0);
    });
  });

  it("ends the open sign-ins of a student whose address the file changes", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const changed = await addWithAccount(
        db,
        program,
        "9900004171",
        "lama.uji@kampus.example",
      );
      const account = await accountOf(db, changed);
      await db.insert(sessions).values({
        tokenHash: "uji-sesi-lama",
        accountId: account?.id ?? "",
        lastSeenAt: new Date(),
      });

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile({ nim: "9900004171", email: "baru.uji@kampus.example" }),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({ updated: 1 });
      const open = await db
        .select({ id: sessions.id })
        .from(sessions)
        .where(eq(sessions.accountId, account?.id ?? ""));
      expect(open).toEqual([]);
    });
  });

  it("keeps the Agama, Tanggal lahir and Tempat lahir of a registered student where the cells are empty, and saves the rest", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      await addTestStudent(db, program, {
        nim: "9900004181",
        name: "Terdaftar Uji",
        religion: "buddhist",
        birthDate: "2004-01-31",
        birthPlace: "Kota Lama",
      });
      const before = await studentWithNim(db, "9900004181");
      const empty = { agama: "", tanggal: "", tempat: "" };

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile(
          { nim: "9900004181", kelas: "1-01", ...empty },
          { nim: "9900004182", ...empty },
        ),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({
        saved: 0,
        updated: 1,
        preview: {
          broken: 1,
          firstSkipped: [
            { row: 3, nim: "9900004182", reason: "Agama wajib diisi." },
          ],
        },
      });
      expect(await studentWithNim(db, "9900004181")).toEqual({
        ...before,
        className: "1-01",
        version: before.version + 1,
      });
    });
  });

  it("saves the last row once when a registered student is in the file twice, one row with an empty Agama", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      await addTestStudent(db, program, {
        nim: "9900004191",
        name: "Ganda Uji",
        religion: "buddhist",
      });

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile(
          { nim: "9900004191", kelas: "1-01" },
          { nim: "9900004191", kelas: "2-02", agama: "" },
        ),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({
        saved: 0,
        updated: 1,
        preview: { repeated: 1, broken: 0, registered: 0, firstSkipped: [] },
      });
      const after = await studentWithNim(db, "9900004191");
      expect(after).toMatchObject({ className: "2-02", religion: "buddhist" });
    });
  });

  it("takes a student whose Tahapan the file changes out of their group, ending it when left empty, and keeps one whose Tahapan stays", async () => {
    await inTestDatabase(async (db) => {
      const context = await contextWithProgram(db);
      const program = context.programs[0]?.id ?? 0;
      const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
      const mentor = await addTestActor(db, "Pengasuh Uji", ["mentor"]);
      const moved = await addWithAccount(db, program, "9900004191", null);
      const stays = await addWithAccount(db, program, "9900004192", null);
      await db
        .update(students)
        .set({ semester: 3, stage: 2 })
        .where(inArray(students.id, [moved, stays]));
      const left = await addTestMentorGroup(db, program, {
        number: 1,
        stage: 2,
        memberIds: [moved],
        mentorId: mentor.id,
        entryPath: "transfer",
      });
      const kept = await addTestMentorGroup(db, program, {
        number: 2,
        stage: 2,
        memberIds: [stays],
        mentorId: mentor.id,
        entryPath: "transfer",
      });

      const saved = await saveStudentFile(
        db,
        null,
        actor,
        csvFile(
          { nim: "9900004191" },
          { nim: "9900004192", semesterAndStage: "4,Penumbuhan" },
        ),
        context,
      );

      expect(saved.ok && saved.value.updated).toBe(2);
      const members = await db
        .select({ studentId: mentorGroupMembers.studentId })
        .from(mentorGroupMembers)
        .where(inArray(mentorGroupMembers.groupId, [left, kept]));
      expect(members).toEqual([{ studentId: stays }]);
      const groups = await db
        .select({ id: mentorGroups.id, endedBy: mentorGroups.endedBy })
        .from(mentorGroups)
        .where(inArray(mentorGroups.id, [left, kept]));
      expect(groups.find((one) => one.id === left)?.endedBy).toBe(actor.id);
      expect(groups.find((one) => one.id === kept)?.endedBy).toBeNull();
    });
  });
});
