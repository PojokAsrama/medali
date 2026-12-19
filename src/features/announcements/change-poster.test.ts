import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { versionOf } from "@/db/row-version";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { changePoster } from "./change-poster";
import { dayIsFull, NO_TITLE, UNKNOWN_AUDIENCE } from "./poster-input";
import {
  NOT_ALLOWED,
  POSTER_CHANGED,
  POSTER_GONE,
  POSTER_OUT_OF_DATE,
} from "./poster-messages";
import {
  AT,
  addActor,
  addProgram,
  addStudent,
  FIELDS,
  insertPoster,
  KEPT,
  PICTURE,
  storedPoster,
} from "./test-posters";

const inTestDatabase = withTestDatabase();
const VERSION = versionOf(AT);
const OLD_KEY = "uji/lama";

async function addRecords(db: Database) {
  const staff = await addActor(db, ["upk_staff"]);
  const store = memoryStore();
  await store.put(OLD_KEY, { bytes: PICTURE.bytes, contentType: "image/jpeg" });
  const id = await insertPoster(db, staff.id, { pictureKey: OLD_KEY });
  return { staff, store, id };
}

describe("changePoster", () => {
  it("changes the fields and leaves the picture when none is sent", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store, id } = await addRecords(db);

      const answer = await changePoster(
        db,
        store,
        staff,
        id,
        VERSION,
        FIELDS,
        null,
        AT,
      );

      expect(answer).toEqual({ ok: true, value: POSTER_CHANGED });
      const kept = await storedPoster(db, id);
      expect(kept).toMatchObject({ ...KEPT, pictureKey: OLD_KEY });
      expect(versionOf(kept?.changedAt ?? AT)).not.toBe(VERSION);
    });
  });

  it("puts a new picture in place of the old one, which leaves the storage", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store, id } = await addRecords(db);

      await changePoster(db, store, staff, id, VERSION, FIELDS, PICTURE, AT);

      const kept = await storedPoster(db, id);
      expect(kept?.pictureKey).not.toBe(OLD_KEY);
      expect([...store.files.keys()]).toEqual([kept?.pictureKey]);
    });
  });

  it("refuses a poster changed since the form was opened, and drops the sent picture", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store, id } = await addRecords(db);
      const change = () =>
        changePoster(db, store, staff, id, VERSION, FIELDS, PICTURE, AT);
      await change();
      const before = await storedPoster(db, id);

      expect(await change()).toEqual(POSTER_OUT_OF_DATE);
      expect(await storedPoster(db, id)).toEqual(before);
      expect(store.files.size).toBe(1);
    });
  });

  it("does not count the poster itself among the five of a day, but does count five others", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store, id } = await addRecords(db);
      await addStudent(db, 2912, await addProgram(db, "Uji Pajak"));
      for (let at = 0; at < 4; at++) await insertPoster(db, staff.id);
      const change = (version: string) =>
        changePoster(db, store, staff, id, version, FIELDS, null, AT);

      expect((await change(VERSION)).ok).toBe(true);

      await insertPoster(db, staff.id);
      const now = versionOf((await storedPoster(db, id))?.changedAt ?? AT);
      expect(await change(now)).toEqual({
        ok: false,
        error: dayIsFull("2913-10-14", "Uji Pajak angkatan 2912"),
      });
    });
  });

  it("changes who the poster is for, and refuses a prodi that does not exist", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store, id } = await addRecords(db);
      const program = await addProgram(db, "Uji Pajak");
      const change = (studyProgramId: number) => {
        const fields = {
          ...FIELDS,
          audience: "some",
          cohortYears: ["2912"],
          studyProgramIds: [String(studyProgramId)],
        };
        return changePoster(db, store, staff, id, VERSION, fields, null, AT);
      };

      expect(await change(999_999_999)).toEqual({
        ok: false,
        error: UNKNOWN_AUDIENCE,
      });
      expect((await change(program)).ok).toBe(true);
      expect(await storedPoster(db, id)).toMatchObject({
        cohortYears: [2912],
        studyProgramIds: [program],
      });
    });
  });

  it("changes the title of a poster that is over", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store, id } = await addRecords(db);
      const past = { ...FIELDS, startsOn: "2913-01-01", endsOn: "2913-01-02" };

      const answer = await changePoster(
        db,
        store,
        staff,
        id,
        VERSION,
        past,
        null,
        AT,
      );

      expect(answer.ok).toBe(true);
    });
  });

  it("refuses wrong fields, a poster that is gone, and every other role", async () => {
    await inTestDatabase(async (db) => {
      const { staff, store, id } = await addRecords(db);
      const student = await addActor(db, ["student", "mentor"]);
      const before = await storedPoster(db, id);
      const change = (actor: typeof staff, of: string, title: string) =>
        changePoster(
          db,
          store,
          actor,
          of,
          VERSION,
          { ...FIELDS, title },
          null,
          AT,
        );

      expect(await change(staff, id, "")).toEqual({
        ok: false,
        error: NO_TITLE,
      });
      expect(await change(staff, crypto.randomUUID(), "Baru")).toEqual(
        POSTER_GONE,
      );
      expect(await change(staff, "bukan-kunci", "Baru")).toEqual(POSTER_GONE);
      expect(await change(student, id, "Baru")).toEqual(NOT_ALLOWED);
      expect(await storedPoster(db, id)).toEqual(before);
    });
  });
});
