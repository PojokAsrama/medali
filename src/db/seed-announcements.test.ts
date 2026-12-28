import { describe, expect, it } from "vitest";
import { readRunningPosters } from "@/features/announcements/read-posters";
import { addActor, addStudent } from "@/features/announcements/test-posters";
import { memoryStore } from "@/files/memory-store";
import { announcementPosters } from "./schema";
import {
  addSampleAnnouncements,
  samplePosterPicturesAdded,
} from "./seed-announcements";
import { listStudyPrograms } from "./study-programs";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

describe("the sample posters", () => {
  it("has some running today, and gives each a picture once", async () => {
    await inTestDatabase(async (db) => {
      const unit = await addActor(db, ["head_of_unit"]);
      const student = await addActor(db, ["student"]);
      const programs = await listStudyPrograms(db);
      const tax = programs.find(({ name }) => name === "D3 Pajak");
      const meant = await addStudent(db, 2912, tax?.id ?? 0);
      await addSampleAnnouncements(db, "2913-10-15", unit.id);
      const store = memoryStore();

      expect(await samplePosterPicturesAdded(db, store)).toBe(
        "Sample poster pictures added: 5.",
      );
      expect(await samplePosterPicturesAdded(db, store)).toBe(
        "Sample poster pictures added: 0.",
      );

      const running = await readRunningPosters(db, student, "2913-10-15");
      expect(running).toHaveLength(2);
      const forOneProgram = await readRunningPosters(db, meant, "2913-10-15");
      expect(forOneProgram).toHaveLength(3);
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
