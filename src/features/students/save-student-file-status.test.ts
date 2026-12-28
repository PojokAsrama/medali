// Sample Tahun akademik of this file: 7704 to 7704.
// Sample NIMs of this file: 9936010000 to 9936010099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { moveStudentsOn } from "@/academic-periods/move-students-on";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  dormCompanions,
  dormResidentChoices,
  dormRooms,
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
  addTestProgram,
  addTestStudent,
  type TestActor,
} from "./test-records";

const inTestDatabase = withTestDatabase();

const PROGRAM = "Prodi Uji Status Berkas";

interface TestRow {
  nim: string;
  status: string;
  kelas?: string;
  semester?: string;
  tahapan?: string;
}

/**
 * A file of rows for made-up students, each with the data they are
 * registered with but for its Status, Kelas, Semester and Tahapan.
 */
function csvFile(...rows: TestRow[]): UploadedFile {
  const titles = FILE_COLUMNS.map((column) => column.title).join(",");
  const lines = rows.map(
    (row) =>
      `${row.nim},Status Uji,${PROGRAM},Reguler,P,2024,${row.kelas ?? ""},,,,,,${row.status},,Islam,08/17/2005,Kota Contoh,${row.semester ?? "1"},${row.tahapan ?? "Penanaman"}`,
  );
  const text = [titles, ...lines].join("\n");
  return { name: "status.csv", bytes: new TextEncoder().encode(text) };
}

interface TestRows {
  context: InputContext;
  actor: TestActor;
  program: number;
}

async function prepare(db: Database): Promise<TestRows> {
  const program = await addTestProgram(db, PROGRAM);
  const actor = await addTestActor(db, "Pegawai Uji", ["upk_staff"]);
  const context = {
    programs: [{ id: program, name: PROGRAM }],
    cohortYears: cohortChoices(2026),
    campusEnding: "@kampus.example",
    today: "2026-11-10",
  };
  return { context, actor, program };
}

function addRegistered(
  db: Database,
  program: number,
  nim: string,
  status: "active" | "on_leave" | "inactive" = "active",
): Promise<string> {
  return addTestStudent(db, program, {
    nim,
    name: "Status Uji",
    cohortYear: 2024,
    religion: "islam",
    birthDate: "2005-08-17",
    birthPlace: "Kota Contoh",
    status,
  });
}

async function statusOf(db: Database, nim: string) {
  const [found] = await db
    .select({ status: students.status })
    .from(students)
    .where(eq(students.nim, nim));
  return found?.status;
}

/** Makes a student kakak pendamping of Cipta Bakti, in a room. */
async function makeCompanion(db: Database, studentId: string): Promise<void> {
  const [room] = await db
    .insert(dormRooms)
    .values({ dorm: "cipta_bakti", floor: 1, number: "KB101", capacity: 4 })
    .returning({ id: dormRooms.id });
  if (!room) throw new Error("The room was not added.");
  await db
    .insert(dormCompanions)
    .values({ studentId, dorm: "cipta_bakti", roomId: room.id });
}

async function dutyOf(db: Database, studentId: string) {
  const [duty] = await db
    .select({
      isActive: dormCompanions.isActive,
      roomId: dormCompanions.roomId,
    })
    .from(dormCompanions)
    .where(eq(dormCompanions.studentId, studentId));
  return duty;
}

async function chosenDormOf(db: Database, studentId: string) {
  const [chosen] = await db
    .select({ dorm: dormResidentChoices.dorm })
    .from(dormResidentChoices)
    .where(eq(dormResidentChoices.studentId, studentId));
  return chosen;
}

const ENDED = { isActive: false, roomId: null };

async function semesterOf(db: Database, nim: string) {
  const [found] = await db
    .select({
      semester: students.semester,
      stage: students.stage,
      semesterInStage: students.semesterInStage,
      semesterSetOn: students.semesterSetOn,
    })
    .from(students)
    .where(eq(students.nim, nim));
  return found;
}

describe("saveStudentFile, for the Semester and Tahapan", () => {
  it("changes them for a registered student and gives them to a new one, set on the day of the save, and finds nothing to change in the same ones", async () => {
    await inTestDatabase(async (db) => {
      const { context, actor, program } = await prepare(db);
      await addRegistered(db, program, "9936010051");
      await addRegistered(db, program, "9936010052");

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile(
          {
            nim: "9936010051",
            status: "Aktif",
            semester: "4",
            tahapan: "Penumbuhan",
          },
          { nim: "9936010052", status: "Aktif" },
          {
            nim: "9936010053",
            status: "Aktif",
            semester: "Semester 3",
            tahapan: "penanaman",
          },
        ),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({ saved: 1, updated: 1 });
      expect(saved.ok && saved.value.preview.firstUpdated).toEqual([
        {
          row: 2,
          nim: "9936010051",
          name: "Status Uji",
          changes: "Semester: Semester 4; Tahapan: Penumbuhan",
        },
      ]);
      expect(await semesterOf(db, "9936010051")).toEqual({
        semester: 4,
        stage: 2,
        semesterInStage: 2,
        semesterSetOn: context.today,
      });
      expect(await semesterOf(db, "9936010053")).toEqual({
        semester: 3,
        stage: 1,
        semesterInStage: 1,
        semesterSetOn: context.today,
      });
    });
  });
});

describe("saveStudentFile, for the Semester and Tahapan once a period began", () => {
  it("reads a registered student where they are on the day of the file, and keeps them there when only the status changes", async () => {
    await inTestDatabase(async (db) => {
      const prepared = await prepare(db);
      const { actor, program } = prepared;
      const context = { ...prepared.context, today: "7704-10-12" };
      await db.insert(academicPeriods).values({
        startYear: 7704,
        term: "odd",
        startsOn: "7704-08-01",
        endsOn: "7705-01-31",
      });
      await addRegistered(db, program, "9936010061");
      await db
        .update(students)
        .set({ semester: 3, semesterSetOn: "2026-11-10" })
        .where(eq(students.nim, "9936010061"));
      await moveStudentsOn(db, context.today);

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile({
          nim: "9936010061",
          status: "Cuti",
          semester: "4",
          tahapan: "Penanaman",
        }),
        context,
      );

      expect(saved.ok && saved.value.preview.firstUpdated).toEqual([
        {
          row: 2,
          nim: "9936010061",
          name: "Status Uji",
          changes: "Status: Cuti",
        },
      ]);
      expect(await semesterOf(db, "9936010061")).toEqual({
        semester: 4,
        stage: 1,
        semesterInStage: 2,
        semesterSetOn: "7704-10-12",
      });
    });
  });
});

describe("saveStudentFile, for the Status of registered students", () => {
  it("saves a new status, keeps one with an empty cell, and counts the changes in the message", async () => {
    await inTestDatabase(async (db) => {
      const { context, actor, program } = await prepare(db);
      await addRegistered(db, program, "9936010001");
      await addRegistered(db, program, "9936010002", "on_leave");
      await addRegistered(db, program, "9936010003", "inactive");

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile(
          { nim: "9936010001", status: " NON AKTIF " },
          { nim: "9936010002", status: "", kelas: "1-01" },
          { nim: "9936010003", status: "aktif" },
        ),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({ saved: 0, updated: 3 });
      expect(await statusOf(db, "9936010001")).toBe("inactive");
      expect(await statusOf(db, "9936010002")).toBe("on_leave");
      expect(await statusOf(db, "9936010003")).toBe("active");
      expect(saved.ok && savedMessage("status.csv", saved.value)).toBe(
        "3 baris dari status.csv tersimpan: 0 mahasiswa ditambahkan, 3 diperbarui, 2 di antaranya berubah status.",
      );
    });
  });

  it.each(["Cuti", "Non Aktif"])(
    "ends the duty of a kakak pendamping, who leaves the room, and the dorm chosen by hand when the status becomes %s",
    async (status) => {
      await inTestDatabase(async (db) => {
        const { context, actor, program } = await prepare(db);
        const id = await addRegistered(db, program, "9936010011");
        await makeCompanion(db, id);
        await db.insert(dormResidentChoices).values({
          studentId: id,
          dorm: "cipta_bakti",
          setBy: actor.id,
          setAt: new Date(),
        });

        const saved = await saveStudentFile(
          db,
          memoryStore(),
          actor,
          csvFile({ nim: "9936010011", status }),
          context,
        );

        expect(saved.ok).toBe(true);
        expect(await dutyOf(db, id)).toEqual(ENDED);
        expect(await chosenDormOf(db, id)).toBeUndefined();
      });
    },
  );

  it("settles many students of one file at once, each as the form would", async () => {
    await inTestDatabase(async (db) => {
      const { context, actor, program } = await prepare(db);
      const nims = Array.from({ length: 6 }, (_, index) =>
        String(9936010041 + index),
      );
      const ids = [];
      for (const nim of nims) ids.push(await addRegistered(db, program, nim));
      const [room] = await db
        .insert(dormRooms)
        .values({ dorm: "cipta_bakti", floor: 1, number: "KB102", capacity: 6 })
        .returning({ id: dormRooms.id });
      if (!room) throw new Error("The room was not added.");
      await db.insert(dormCompanions).values(
        ids.map((studentId) => ({
          studentId,
          dorm: "cipta_bakti" as const,
          roomId: room.id,
        })),
      );
      await db.insert(dormResidentChoices).values(
        ids.map((studentId) => ({
          studentId,
          dorm: "cipta_bakti" as const,
          setBy: actor.id,
          setAt: new Date(),
        })),
      );
      const statuses = ["Cuti", "Non Aktif", "Cuti", "Aktif", "", "Aktif"];
      const kept = [ids[3], ids[4], ids[5]];

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile(
          ...nims.map((nim, index) => ({
            nim,
            status: statuses[index] ?? "",
            kelas: "4-01",
          })),
        ),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({
        updated: 6,
        statusChanged: 3,
      });
      for (const id of ids) {
        const stays = kept.includes(id);
        expect(await dutyOf(db, id)).toEqual(
          stays ? { isActive: true, roomId: room.id } : ENDED,
        );
        expect(await chosenDormOf(db, id)).toEqual(
          stays ? { dorm: "cipta_bakti" } : undefined,
        );
      }
    });
  });

  it("leaves the duty ended when the status becomes Aktif again, as the form does", async () => {
    await inTestDatabase(async (db) => {
      const { context, actor, program } = await prepare(db);
      const id = await addRegistered(db, program, "9936010021");
      await makeCompanion(db, id);
      await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile({ nim: "9936010021", status: "Cuti" }),
        context,
      );

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile({ nim: "9936010021", status: "Aktif" }),
        context,
      );

      expect(saved.ok).toBe(true);
      expect(await statusOf(db, "9936010021")).toBe("active");
      expect(await dutyOf(db, id)).toEqual(ENDED);
    });
  });

  it("ends the duty of a kakak pendamping whose Tahapan becomes Penanaman while the status stays Aktif, as the form does", async () => {
    await inTestDatabase(async (db) => {
      const prepared = await prepare(db);
      const { actor, program } = prepared;
      const context = { ...prepared.context, today: "7704-10-12" };
      await db.insert(academicPeriods).values({
        startYear: 7704,
        term: "odd",
        startsOn: "7704-08-01",
        endsOn: "7705-01-31",
      });
      const id = await addRegistered(db, program, "9936010071");
      await db
        .update(students)
        .set({
          semester: 3,
          stage: 2,
          semesterInStage: 1,
          semesterSetOn: "7704-09-01",
        })
        .where(eq(students.id, id));
      await makeCompanion(db, id);
      expect((await dutyOf(db, id))?.isActive).toBe(true);

      const saved = await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile({
          nim: "9936010071",
          status: "Aktif",
          semester: "1",
          tahapan: "Penanaman",
        }),
        context,
      );

      expect(saved.ok && saved.value).toMatchObject({
        updated: 1,
        statusChanged: 0,
      });
      expect(await statusOf(db, "9936010071")).toBe("active");
      expect(await dutyOf(db, id)).toEqual(ENDED);
    });
  });

  it("keeps the duty of a kakak pendamping whose status stays Aktif", async () => {
    await inTestDatabase(async (db) => {
      const { context, actor, program } = await prepare(db);
      const id = await addRegistered(db, program, "9936010031");
      await makeCompanion(db, id);
      const before = await dutyOf(db, id);

      await saveStudentFile(
        db,
        memoryStore(),
        actor,
        csvFile({ nim: "9936010031", status: "Aktif", kelas: "3-01" }),
        context,
      );

      expect(await dutyOf(db, id)).toEqual(before);
      expect(before?.isActive).toBe(true);
    });
  });
});
