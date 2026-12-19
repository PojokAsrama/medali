import { afterEach, describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { versionOf } from "@/db/row-version";
import { accounts, announcementPosters, students } from "@/db/schema";
import { listStudyPrograms } from "@/db/study-programs";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { memoryStore } from "@/files/memory-store";
import { addPoster } from "./add-poster";
import { changePoster } from "./change-poster";
import { POSTER_GONE } from "./poster-messages";
import { removePoster } from "./remove-poster";
import {
  AT,
  addActor,
  addStudent,
  FIELDS,
  insertPoster,
  PICTURE,
} from "./test-posters";

/*
 * Two saves at the same moment need two connections that both see the
 * saved rows, so these checks have a database of their own.
 */
const own = withOwnTestDatabase("poster");

afterEach(async () => {
  await own.db.delete(announcementPosters);
  await own.db.delete(accounts);
  await own.db.delete(students);
});

async function addRecords() {
  const staff = await addActor(own.db, ["upk_staff"]);
  const store = memoryStore();
  await store.put("uji/lama", {
    bytes: PICTURE.bytes,
    contentType: "image/jpeg",
  });
  const id = await insertPoster(own.db, staff.id, { pictureKey: "uji/lama" });
  const change = (db: Database) =>
    changePoster(db, store, staff, id, versionOf(AT), FIELDS, PICTURE, AT);
  const remove = (db: Database) => removePoster(db, store, staff, id);
  return { staff, store, change, remove };
}

describe("two saves of posters at the same moment", () => {
  it("tell the one who changes a poster being removed that it is gone, and keep no picture", async () => {
    const { store, change, remove } = await addRecords();

    const both = await own.atOnce(remove, change);

    expect(both.later).toEqual(POSTER_GONE);
    expect(store.files.size).toBe(0);
  });

  it("remove the new picture when a poster being changed is removed", async () => {
    const { store, change, remove } = await addRecords();

    const both = await own.atOnce(change, remove);

    expect(both.later.ok).toBe(true);
    expect(store.files.size).toBe(0);
  });

  it("give the last room of a day to one of two new posters", async () => {
    const { staff, store } = await addRecords();
    const [program] = await listStudyPrograms(own.db);
    await addStudent(own.db, 2912, program?.id ?? 0);
    for (let at = 0; at < 3; at++) await insertPoster(own.db, staff.id);
    const add = (db: Database) =>
      addPoster(db, store, staff, crypto.randomUUID(), FIELDS, PICTURE, AT);

    const both = await own.atOnce(add, add);

    expect(both.sooner.ok).toBe(true);
    expect(both.later.ok).toBe(false);
  });
});
