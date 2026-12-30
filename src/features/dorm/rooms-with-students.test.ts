import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
  DAY,
  placeTestResident,
} from "@/dorms/test-records";
import { readRoomsWithStudents } from "./rooms-with-students";
import { addTestCompanion } from "./test-records";

const inTestDatabase = withTestDatabase();

/* The room numbers and NIMs here are used by no other file of checks. */
const DORM = "cipta_bakti" as const;

describe("readRoomsWithStudents", () => {
  it("has the rooms with students by floor and number, and leaves out an empty room and one with only a kakak pendamping", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Kamar Berisi");
      const addRoom = (number: string, floor: number) =>
        addTestRoom(db, { number, floor });
      const addStudent = (nim: string) =>
        addTestStudent(db, program, {
          nim,
          name: `Penghuni Uji ${nim}`,
        });
      const upstairs = await addRoom("UM301", 3);
      const below = await addRoom("UM202", 2);
      await addRoom("UM203", 2);
      const ofCompanion = await addRoom("UM204", 2);
      for (const nim of ["9982410001", "9982410002"]) {
        await placeTestResident(db, below, await addStudent(nim));
      }
      await placeTestResident(db, upstairs, await addStudent("9982410003"));
      await addTestCompanion(db, await addStudent("9982410004"), {
        roomId: ofCompanion,
      });

      expect(await readRoomsWithStudents(db, DORM, DAY)).toEqual([
        { id: below, floor: 2, number: "UM202" },
        { id: upstairs, floor: 3, number: "UM301" },
      ]);
    });
  });
});
