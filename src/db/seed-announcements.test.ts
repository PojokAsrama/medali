import { describe, expect, it } from "vitest";
import { readRunningPosters } from "@/features/announcements/read-posters";
import { addActor } from "@/features/announcements/test-posters";
import { memoryStore } from "@/files/memory-store";
import { announcementPosters } from "./schema";
import {
  addSampleAnnouncements,
  samplePosterPicturesAdded,
} from "./seed-announcements";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

describe("the sample posters", () => {
  it("has some running today, and gives each a picture once", async () => {
    await inTestDatabase(async (db) => {
      const unit = await addActor(db, ["head_of_unit"]);
      const student = await addActor(db, ["student"]);
      await addSampleAnnouncements(db, "2913-10-15", unit.id);
      const store = memoryStore();

      expect(await samplePosterPicturesAdded(db, store)).toBe(
        "Sample poster pictures added: 4.",
      );
      expect(await samplePosterPicturesAdded(db, store)).toBe(
        "Sample poster pictures added: 0.",
      );

      const running = await readRunningPosters(db, student, "2913-10-15");
      expect(running).toHaveLength(2);
      expect(running.every(({ hasPicture }) => hasPicture)).toBe(true);
      const stored = await db.select().from(announcementPosters);
      for (const { pictureKey } of stored) {
        expect(store.files.has(pictureKey ?? "")).toBe(true);
      }
    });
  });

  it("keeps no picture without a storage", async () => {
    await inTestDatabase(async (db) => {
      expect(await samplePosterPicturesAdded(db, null)).toContain("no sample");
    });
  });
});
