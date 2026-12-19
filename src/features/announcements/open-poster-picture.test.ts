import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { openPosterPicture } from "./open-poster-picture";
import {
  addActor,
  addProgram,
  addStudent,
  insertPoster,
  PICTURE,
  TODAY,
} from "./test-posters";

const inTestDatabase = withTestDatabase();

async function addRecords(db: Database) {
  const staff = await addActor(db, ["upk_staff"]);
  const store = memoryStore();
  const file = { bytes: PICTURE.bytes, contentType: "image/jpeg" };
  await store.put("uji/tayang", file);
  await store.put("uji/nanti", file);
  const running = await insertPoster(db, staff.id, {
    pictureKey: "uji/tayang",
  });
  const upcoming = await insertPoster(db, staff.id, {
    pictureKey: "uji/nanti",
    startsOn: "2913-10-16",
  });
  return { staff, store, running, upcoming };
}

describe("openPosterPicture", () => {
  it("opens a running poster to a student, and none that does not run", async () => {
    await inTestDatabase(async (db) => {
      const { store, running, upcoming } = await addRecords(db);
      const student = await addActor(db, ["student"]);

      const opened = await openPosterPicture(
        db,
        store,
        student,
        running,
        TODAY,
      );

      expect(opened).toMatchObject({
        ok: true,
        file: { contentType: "image/jpeg", bytes: PICTURE.bytes },
      });
      expect(
        await openPosterPicture(db, store, student, upcoming, TODAY),
      ).toEqual({ ok: false, refusal: "not-found" });
    });
  });

  it("refuses a student the picture of a poster that is not for them", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store } = await addRecords(db);
      await store.put("uji/sasaran", {
        bytes: PICTURE.bytes,
        contentType: "image/jpeg",
      });
      const program = await addProgram(db, "Uji Pajak");
      const id = await insertPoster(db, staff.id, {
        pictureKey: "uji/sasaran",
        cohortYears: [2912],
      });
      const meant = await addStudent(db, 2912, program);
      const other = await addStudent(db, 2911, program);

      const opened = await openPosterPicture(db, store, meant, id, TODAY);
      expect(opened.ok).toBe(true);
      expect(await openPosterPicture(db, store, other, id, TODAY)).toEqual({
        ok: false,
        refusal: "not-found",
      });
    });
  });

  it("opens a poster that does not run to those who manage posters", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store, upcoming } = await addRecords(db);

      const opened = await openPosterPicture(db, store, staff, upcoming, TODAY);

      expect(opened.ok).toBe(true);
    });
  });

  it("refuses a visitor who is not signed in, other roles, and an address that is no poster", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store, running } = await addRecords(db);
      const mentor = await addActor(db, ["mentor"]);
      const open = (account: typeof mentor | null, id: string) =>
        openPosterPicture(db, store, account, id, TODAY);

      expect(await open(null, running)).toEqual({
        ok: false,
        refusal: "not-signed-in",
      });
      expect(await open(mentor, running)).toEqual({
        ok: false,
        refusal: "not-allowed",
      });
      expect(await open(staff, "bukan-kunci")).toEqual({
        ok: false,
        refusal: "not-found",
      });
    });
  });

  it("says the storage cannot be reached", async () => {
    await inTestDatabase(async (db) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { staff, store, running } = await addRecords(db);
      const broken = {
        ...store,
        async get() {
          throw new Error("The file storage cannot be reached.");
        },
      };

      expect(
        await openPosterPicture(db, broken, staff, running, TODAY),
      ).toEqual({ ok: false, refusal: "unreachable" });
      vi.restoreAllMocks();
    });
  });
});
