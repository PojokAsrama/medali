// Sample Tahun akademik of this file: 7712 to 7712.
// Sample NIMs of this file: 9977203000 to 9977203099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { addProofSetting } from "@/features/dorm/test-cleaning-proofs";
import { memoryStore } from "@/files/memory-store";
import type { Database } from "./connect";
import { samplePhotoBytes } from "./sample-attendance-photo";
import { dormCleaningPhotos } from "./schema";
import {
  addSampleCleaningPhotos,
  sampleCleaningPhotosAdded,
} from "./seed-cleaning-photos";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

/** A photo before and a selfie after of a duty, without a file. */
async function addRecords(db: Database) {
  const setting = await addProofSetting(
    db,
    7712,
    "7712-10-13",
    ["9977203001", "9977203002", "9977203003"],
    ["BK301", "BK302"],
  );
  const photo = (side: "before" | "after", photoKey: string | null) => ({
    id: crypto.randomUUID(),
    dutyId: setting.dutyId,
    side,
    sentBy: setting.ani.studentId,
    photoKey,
    sentAt: new Date(),
  });
  const before = photo("before", null);
  const after = photo("after", null);
  await db.insert(dormCleaningPhotos).values([before, after]);
  return { before: before.id, after: after.id };
}

async function photoKeyOf(db: Database, id: string): Promise<string | null> {
  const [photo] = await db
    .select({ photoKey: dormCleaningPhotos.photoKey })
    .from(dormCleaningPhotos)
    .where(eq(dormCleaningPhotos.id, id));
  return photo?.photoKey ?? null;
}

describe("addSampleCleaningPhotos", () => {
  it("gives the drawn picture to each photo of a proof without a file, each a copy of its own", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();

      const added = await addSampleCleaningPhotos(db, store);

      const beforeKey = await photoKeyOf(db, records.before);
      const afterKey = await photoKeyOf(db, records.after);
      expect(added).toBe(2);
      expect(beforeKey).toMatch(/^cleaning-photos\//);
      expect(afterKey).toMatch(/^cleaning-photos\//);
      expect(beforeKey).not.toBe(afterKey);
      expect(store.files.get(beforeKey ?? "")).toEqual({
        bytes: samplePhotoBytes(),
        contentType: "image/jpeg",
      });
    });
  });

  it("adds nothing the second time", async () => {
    await inTestDatabase(async (db) => {
      await addRecords(db);
      const store = memoryStore();
      await addSampleCleaningPhotos(db, store);

      expect(await addSampleCleaningPhotos(db, store)).toBe(0);
      expect(store.files.size).toBe(2);
    });
  });
});

describe("sampleCleaningPhotosAdded", () => {
  it("keeps nothing and says so where the file storage settings are empty", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      expect(await sampleCleaningPhotosAdded(db, null)).toBe(
        "The file storage settings are empty; no sample cleaning photo is kept.",
      );
      expect(await photoKeyOf(db, records.before)).toBeNull();
    });
  });

  it("says how many photos were added", async () => {
    await inTestDatabase(async (db) => {
      await addRecords(db);

      expect(await sampleCleaningPhotosAdded(db, memoryStore())).toBe(
        "Sample cleaning photos added: 2.",
      );
    });
  });
});
