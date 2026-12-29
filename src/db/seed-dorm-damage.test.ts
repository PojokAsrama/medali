import { describe, expect, it } from "vitest";
import { memoryStore } from "@/files/memory-store";
import { sampleDamagePhotosAdded } from "./seed-damage-photos";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

describe("sampleDamagePhotosAdded", () => {
  it("says so where file keeping is off", async () => {
    await inTestDatabase(async (db) => {
      expect(await sampleDamagePhotosAdded(db, null)).toBe(
        "The file storage settings are empty; no sample damage photo is kept.",
      );
    });
  });

  it("finds none left the second time", async () => {
    await inTestDatabase(async (db) => {
      const store = memoryStore();
      await sampleDamagePhotosAdded(db, store);

      expect(await sampleDamagePhotosAdded(db, store)).toBe(
        "Sample damage photos added: 0.",
      );
    });
  });
});
