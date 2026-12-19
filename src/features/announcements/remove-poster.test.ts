import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { NOT_ALLOWED, POSTER_GONE, POSTER_REMOVED } from "./poster-messages";
import { removePoster } from "./remove-poster";
import { addActor, insertPoster, PICTURE, storedPoster } from "./test-posters";

const inTestDatabase = withTestDatabase();

describe("removePoster", () => {
  it("deletes the poster and its picture, and says a second time that it is gone", async () => {
    await inTestDatabase(async (db) => {
      const staff = await addActor(db, ["upk_staff"]);
      const store = memoryStore();
      const file = { bytes: PICTURE.bytes, contentType: "image/jpeg" };
      await store.put("uji/hapus", file);
      const id = await insertPoster(db, staff.id, { pictureKey: "uji/hapus" });

      expect(await removePoster(db, store, staff, id)).toEqual({
        ok: true,
        value: POSTER_REMOVED,
      });
      expect(await storedPoster(db, id)).toBeUndefined();
      expect(store.files.size).toBe(0);
      expect(await removePoster(db, store, staff, id)).toEqual(POSTER_GONE);
    });
  });

  it("refuses every other role, and an id that is none", async () => {
    await inTestDatabase(async (db) => {
      const staff = await addActor(db, ["upk_staff"]);
      const student = await addActor(db, ["student", "director"]);
      const id = await insertPoster(db, staff.id);

      expect(await removePoster(db, null, student, id)).toEqual(NOT_ALLOWED);
      expect(await storedPoster(db, id)).toBeDefined();
      expect(await removePoster(db, null, staff, "bukan-kunci")).toEqual(
        POSTER_GONE,
      );
    });
  });
});
