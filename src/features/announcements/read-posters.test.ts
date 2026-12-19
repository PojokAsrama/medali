import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import { readPosterPage, readRunningPosters } from "./read-posters";
import {
  addActor,
  addProgram,
  addStudent,
  insertPoster,
  TODAY,
} from "./test-posters";

const inTestDatabase = withTestDatabase();

describe("readRunningPosters", () => {
  it("gives a student the posters of today, from the first day to the last, the newest first", async () => {
    await inTestDatabase(async (db) => {
      const staff = await addActor(db, ["upk_staff"]);
      const add = (title: string, startsOn: string, endsOn: string) =>
        insertPoster(db, staff.id, { title, startsOn, endsOn });
      await add("Hari terakhir", "2913-10-01", TODAY);
      await add("Hari pertama", TODAY, "2913-10-30");
      await add("Sudah lewat", "2913-10-01", "2913-10-14");
      await add("Belum mulai", "2913-10-16", "2913-10-30");
      const student = await addActor(db, ["student"]);

      const running = await readRunningPosters(db, student, TODAY);

      expect(running.map(({ title }) => title)).toEqual([
        "Hari pertama",
        "Hari terakhir",
      ]);
    });
  });

  it("gives a student only the posters for their angkatan and prodi", async () => {
    await inTestDatabase(async (db) => {
      const staff = await addActor(db, ["upk_staff"]);
      const tax = await addProgram(db, "Uji Pajak");
      const other = await addProgram(db, "Uji Lain");
      const add = (
        title: string,
        cohortYears: number[],
        studyProgramIds: number[],
      ) => insertPoster(db, staff.id, { title, cohortYears, studyProgramIds });
      await add("semua", [], []);
      await add("angkatan", [2911, 2912], []);
      await add("prodi", [], [tax]);
      await add("keduanya", [2912], [tax]);
      const seenBy = async (cohortYear: number, program: number) => {
        const student = await addStudent(db, cohortYear, program);
        const posters = await readRunningPosters(db, student, TODAY);
        return posters.map(({ title }) => title).sort();
      };

      expect(await seenBy(2912, tax)).toEqual([
        "angkatan",
        "keduanya",
        "prodi",
        "semua",
      ]);
      expect(await seenBy(2912, other)).toEqual(["angkatan", "semua"]);
      expect(await seenBy(2910, tax)).toEqual(["prodi", "semua"]);
      expect(await seenBy(2910, other)).toEqual(["semua"]);
      const withoutRecord = await addActor(db, ["student"]);
      const seen = await readRunningPosters(db, withoutRecord, TODAY);
      expect(seen.map(({ title }) => title)).toEqual(["semua"]);
    });
  });

  it("gives none to an account that is no student", async () => {
    await inTestDatabase(async (db) => {
      const staff = await addActor(db, ["upk_staff"]);
      await insertPoster(db, staff.id);

      expect(await readRunningPosters(db, staff, TODAY)).toEqual([]);
    });
  });
});

describe("readPosterPage", () => {
  it("gives those who manage posters all of them, past and to come", async () => {
    await inTestDatabase(async (db) => {
      const staff = await addActor(db, ["upk_staff"]);
      await insertPoster(db, staff.id, {
        startsOn: "2913-01-01",
        endsOn: "2913-01-02",
      });
      await insertPoster(db, staff.id, {
        startsOn: "2913-12-01",
        endsOn: "2913-12-02",
      });

      const read = await readPosterPage(db, staff, 9);

      expect(read).toMatchObject({ page: 1, matching: 2 });
      expect(read?.posters.map(({ startsOn }) => startsOn)).toEqual([
        "2913-12-01",
        "2913-01-01",
      ]);
    });
  });

  it("gives a student no list", async () => {
    await inTestDatabase(async (db) => {
      const student = await addActor(db, ["student"]);
      expect(await readPosterPage(db, student, 1)).toBeNull();
    });
  });
});
