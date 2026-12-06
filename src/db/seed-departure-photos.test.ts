// Sample Tahun akademik of this file: 7612 to 7612.
// Sample NIMs of this file: 9976120000 to 9976120099.
import { eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { addTestResidents } from "@/features/dorm/test-leave";
import { addTestActor } from "@/features/dorm/test-records";
import {
  addApprovedLeave,
  addTestDeparture,
} from "@/features/dorm/test-returns";
import { memoryStore } from "@/files/memory-store";
import type { Database } from "./connect";
import { samplePhotoBytes } from "./sample-attendance-photo";
import { dormDepartureReports, dormLeaves } from "./schema";
import {
  addSampleDeparturePhotos,
  sampleDeparturePhotosAdded,
} from "./seed-departure-photos";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

/** Two reports of leaving without a photo, and one whose photo was sent. */
async function addRecords(db: Database) {
  const [ani] = await addTestResidents(
    db,
    7612,
    "Prodi Uji Foto Keluar Contoh",
    ["9976120001"],
  );
  if (!ani) throw new Error("The resident was not added.");
  const manager = await addTestActor(db, "Pengelola Uji Foto Keluar Contoh", [
    "dorm_manager",
  ]);
  const leaveOn = (day: string) =>
    addApprovedLeave(db, ani.studentId, manager.id, {
      startsAt: `${day}T09:00`,
      endsAt: `${day}T16:00`,
    });
  const firstId = await addTestDeparture(
    db,
    await leaveOn("7612-10-13"),
    "7612-10-13T09:05",
  );
  const secondId = await addTestDeparture(
    db,
    await leaveOn("7612-10-14"),
    "7612-10-14T09:05",
  );
  const sentId = await addTestDeparture(
    db,
    await leaveOn("7612-10-15"),
    "7612-10-15T09:05",
  );
  for (const id of [firstId, secondId]) {
    await db
      .update(dormDepartureReports)
      .set({ photoKey: null })
      .where(eq(dormDepartureReports.id, id));
  }
  return { firstId, secondId, sentId };
}

async function photoKeyOf(db: Database, id: string): Promise<string | null> {
  const [report] = await db
    .select({ photoKey: dormDepartureReports.photoKey })
    .from(dormDepartureReports)
    .where(eq(dormDepartureReports.id, id));
  return report?.photoKey ?? null;
}

describe("addSampleDeparturePhotos", () => {
  it("gives none to the reports of leave whose photos were removed", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const leaves = db
        .select({ id: dormDepartureReports.leaveId })
        .from(dormDepartureReports)
        .where(
          inArray(dormDepartureReports.id, [records.firstId, records.secondId]),
        );
      await db
        .update(dormLeaves)
        .set({ photosRemovedAt: new Date() })
        .where(inArray(dormLeaves.id, leaves));

      expect(await addSampleDeparturePhotos(db, memoryStore())).toBe(0);
      expect(await photoKeyOf(db, records.firstId)).toBeNull();
    });
  });

  it("gives the drawn picture to each report without a photo, each a copy of its own, and leaves a sent photo as it is", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();
      const sentKey = await photoKeyOf(db, records.sentId);

      const added = await addSampleDeparturePhotos(db, store);

      const firstKey = await photoKeyOf(db, records.firstId);
      const secondKey = await photoKeyOf(db, records.secondId);
      expect(added).toBe(2);
      expect(firstKey).toMatch(/^departure-photos\//);
      expect(secondKey).toMatch(/^departure-photos\//);
      expect(firstKey).not.toBe(secondKey);
      expect(store.files.get(firstKey ?? "")).toEqual({
        bytes: samplePhotoBytes(),
        contentType: "image/jpeg",
      });
      expect(await photoKeyOf(db, records.sentId)).toBe(sentKey);
    });
  });

  it("adds nothing the second time", async () => {
    await inTestDatabase(async (db) => {
      await addRecords(db);
      const store = memoryStore();
      await addSampleDeparturePhotos(db, store);

      expect(await addSampleDeparturePhotos(db, store)).toBe(0);
      expect(store.files.size).toBe(2);
    });
  });
});

describe("sampleDeparturePhotosAdded", () => {
  it("keeps nothing and says so where the file storage settings are empty", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      const said = await sampleDeparturePhotosAdded(db, null);

      expect(said).toBe(
        "The file storage settings are empty; no sample departure photo is kept.",
      );
      expect(await photoKeyOf(db, records.firstId)).toBeNull();
    });
  });

  it("says how many photos were added", async () => {
    await inTestDatabase(async (db) => {
      await addRecords(db);

      expect(await sampleDeparturePhotosAdded(db, memoryStore())).toBe(
        "Sample departure photos added: 2.",
      );
    });
  });
});
