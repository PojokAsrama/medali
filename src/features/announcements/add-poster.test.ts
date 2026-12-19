import { describe, expect, it, vi } from "vitest";
import { ROLE_IDS } from "@/auth/role-ids";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { addPoster } from "./add-poster";
import {
  ALREADY_OVER,
  dayIsFull,
  dayIsFullForSome,
  NO_AUDIENCE,
  NO_TITLE,
  UNKNOWN_AUDIENCE,
} from "./poster-input";
import {
  KEPT_OTHERWISE,
  NO_STORAGE,
  NOT_ALLOWED,
  PICTURE_NOT_KEPT,
  POSTER_ADDED,
} from "./poster-messages";
import {
  NO_PICTURE,
  NOT_A_PICTURE,
  PICTURE_FAULTS,
  SENT_PICTURE_MAX_BYTES,
} from "./poster-picture";
import {
  AT,
  addActor,
  addProgram,
  addStudent,
  BROKEN_STORE,
  FIELDS,
  insertPoster,
  KEPT,
  PICTURE,
  storedPoster,
} from "./test-posters";

const inTestDatabase = withTestDatabase();

describe("addPoster", () => {
  it.each(["head_of_unit", "upk_staff"] as const)(
    "keeps a poster and its picture for %s",
    async (role) => {
      await inTestDatabase(async (db) => {
        const actor = await addActor(db, [role]);
        const store = memoryStore();
        const id = crypto.randomUUID();

        const answer = await addPoster(
          db,
          store,
          actor,
          id,
          FIELDS,
          PICTURE,
          AT,
        );

        expect(answer).toEqual({ ok: true, value: POSTER_ADDED });
        const kept = await storedPoster(db, id);
        expect(kept).toMatchObject({ ...KEPT, addedBy: actor.id });
        expect(store.files.has(kept?.pictureKey ?? "")).toBe(true);
      });
    },
  );

  it("refuses every other role, and keeps nothing", async () => {
    await inTestDatabase(async (db) => {
      const others = ROLE_IDS.filter(
        (role) => role !== "head_of_unit" && role !== "upk_staff",
      );
      const actor = await addActor(db, others);
      const store = memoryStore();
      const id = crypto.randomUUID();

      expect(
        await addPoster(db, store, actor, id, FIELDS, PICTURE, AT),
      ).toEqual(NOT_ALLOWED);
      expect(await storedPoster(db, id)).toBeUndefined();
      expect(store.files.size).toBe(0);
    });
  });

  it("keeps a form sent twice once, with one picture", async () => {
    await inTestDatabase(async (db) => {
      const actor = await addActor(db, ["upk_staff"]);
      const store = memoryStore();
      const id = crypto.randomUUID();

      const first = await addPoster(db, store, actor, id, FIELDS, PICTURE, AT);
      const second = await addPoster(db, store, actor, id, FIELDS, PICTURE, AT);

      expect(second).toEqual(first);
      expect(store.files.size).toBe(1);
    });
  });

  it.each([
    [
      "audience",
      { ...FIELDS, audience: "some", cohortYears: ["2912"] },
      PICTURE,
    ],
    ["title", { ...FIELDS, title: "Judul Benar" }, PICTURE],
    [
      "picture",
      FIELDS,
      { ...PICTURE, bytes: new Uint8Array([...PICTURE.bytes, 0]) },
    ],
  ])(
    "says so when a form sent again has another %s than the one kept",
    async (_what, fields, picture) => {
      await inTestDatabase(async (db) => {
        const actor = await addActor(db, ["upk_staff"]);
        const store = memoryStore();
        const id = crypto.randomUUID();
        await addPoster(db, store, actor, id, FIELDS, PICTURE, AT);

        const again = await addPoster(
          db,
          store,
          actor,
          id,
          fields,
          picture,
          AT,
        );

        expect(again).toEqual(KEPT_OTHERWISE);
        expect((await storedPoster(db, id))?.title).toBe(FIELDS.title);
        expect(store.files.size).toBe(1);
      });
    },
  );

  it("refuses a sixth poster on a day, names the day, and keeps no picture", async () => {
    await inTestDatabase(async (db) => {
      const actor = await addActor(db, ["upk_staff"]);
      await addStudent(db, 2912, await addProgram(db, "Uji Pajak"));
      for (let at = 0; at < 5; at++) {
        await insertPoster(db, actor.id, { startsOn: "2913-10-18" });
      }
      const store = memoryStore();

      const answer = await addPoster(
        db,
        store,
        actor,
        crypto.randomUUID(),
        FIELDS,
        PICTURE,
        AT,
      );

      expect(answer).toEqual({
        ok: false,
        error: dayIsFull("2913-10-18"),
      });
      expect(store.files.size).toBe(0);
    });
  });

  it("takes a sixth poster of a day for students who have no five yet", async () => {
    await inTestDatabase(async (db) => {
      const actor = await addActor(db, ["upk_staff"]);
      const full = await addProgram(db, "Uji Pajak");
      const free = await addProgram(db, "Uji Aset");
      await addStudent(db, 2912, full);
      await addStudent(db, 2912, free);
      for (let at = 0; at < 5; at++) {
        await insertPoster(db, actor.id, { studyProgramIds: [full] });
      }
      const add = (program: number | null) =>
        addPoster(
          db,
          memoryStore(),
          actor,
          crypto.randomUUID(),
          {
            ...FIELDS,
            audience: program === null ? "all" : "some",
            studyProgramIds: [String(program)],
          },
          PICTURE,
          AT,
        );

      expect((await add(free)).ok).toBe(true);
      expect((await add(full)).ok).toBe(false);
      expect(await add(null)).toEqual({
        ok: false,
        error: dayIsFullForSome("2913-10-14", "Uji Pajak angkatan 2912"),
      });
    });
  });

  it.each([
    [NO_TITLE, { title: "" }, PICTURE],
    [ALREADY_OVER, { endsOn: "2913-10-14" }, PICTURE],
    [NO_AUDIENCE, { audience: "some" }, PICTURE],
    [
      UNKNOWN_AUDIENCE,
      { audience: "some", studyProgramIds: ["123456789"] },
      PICTURE,
    ],
    [NO_PICTURE, {}, null],
    [NOT_A_PICTURE, {}, { name: "poster.jpg", bytes: new Uint8Array([1, 2]) }],
    [
      PICTURE_FAULTS["too-large"],
      {},
      {
        name: "poster.jpg",
        bytes: new Uint8Array(SENT_PICTURE_MAX_BYTES + 1),
      },
    ],
  ])("refuses with '%s'", async (error, wrong, picture) => {
    await inTestDatabase(async (db) => {
      const actor = await addActor(db, ["upk_staff"]);
      const store = memoryStore();

      const answer = await addPoster(
        db,
        store,
        actor,
        crypto.randomUUID(),
        { ...FIELDS, ...wrong },
        picture,
        AT,
      );

      expect(answer).toEqual({ ok: false, error });
      expect(store.files.size).toBe(0);
    });
  });

  it("saves no poster without a storage, or when the storage fails", async () => {
    await inTestDatabase(async (db) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const actor = await addActor(db, ["upk_staff"]);
      const id = crypto.randomUUID();

      expect(await addPoster(db, null, actor, id, FIELDS, PICTURE, AT)).toEqual(
        NO_STORAGE,
      );
      expect(
        await addPoster(db, BROKEN_STORE, actor, id, FIELDS, PICTURE, AT),
      ).toEqual(PICTURE_NOT_KEPT);
      expect(await storedPoster(db, id)).toBeUndefined();
      vi.restoreAllMocks();
    });
  });
});
