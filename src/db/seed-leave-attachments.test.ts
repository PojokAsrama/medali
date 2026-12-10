// Sample Tahun akademik of this file: 2921 to 2921.
// Sample NIMs of this file: 9937981100 to 9937981199.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { addTestResidents } from "@/features/dorm/test-leave";
import { addTestActor } from "@/features/dorm/test-records";
import { addApprovedLeave } from "@/features/dorm/test-returns";
import { memoryStore } from "@/files/memory-store";
import type { Database } from "./connect";
import { samplePhotoBytes } from "./sample-attendance-photo";
import { dormLeaves } from "./schema";
import {
  addSampleLeaveAttachments,
  sampleAttachmentParts,
  sampleLeaveAttachmentsAdded,
} from "./seed-leave-attachments";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

/**
 * Two requests that name a picture not kept yet, one whose picture was
 * kept, and one sent before a picture was asked for.
 */
async function addRecords(db: Database) {
  const [ani] = await addTestResidents(db, 2921, "Prodi Uji Lampiran Contoh", [
    "9937981101",
  ]);
  if (!ani) throw new Error("The resident was not added.");
  const manager = await addTestActor(db, "Pengelola Uji Lampiran Contoh", [
    "dorm_manager",
  ]);
  const leaveOn = (
    day: number,
    more: Partial<typeof dormLeaves.$inferInsert>,
  ) =>
    addApprovedLeave(
      db,
      ani.studentId,
      manager.id,
      { startsAt: `2921-10-1${day}T09:00`, endsAt: `2921-10-1${day}T16:00` },
      more,
    );
  return {
    firstId: await leaveOn(1, sampleAttachmentParts()),
    secondId: await leaveOn(2, sampleAttachmentParts()),
    sentId: await leaveOn(3, {
      ...sampleAttachmentParts(),
      fileKey: "leave-attachments/sudah-ada",
    }),
    olderId: await leaveOn(4, {}),
  };
}

async function fileKeyOf(db: Database, id: string): Promise<string | null> {
  const [leave] = await db
    .select({ fileKey: dormLeaves.fileKey })
    .from(dormLeaves)
    .where(eq(dormLeaves.id, id));
  return leave?.fileKey ?? null;
}

describe("addSampleLeaveAttachments", () => {
  it("gives none to a request whose picture was removed", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await db
        .update(dormLeaves)
        .set({ fileRemovedAt: new Date() })
        .where(eq(dormLeaves.id, records.firstId));

      expect(await addSampleLeaveAttachments(db, memoryStore())).toBe(1);
      expect(await fileKeyOf(db, records.firstId)).toBeNull();
    });
  });

  it("keeps the drawn picture for each request that names one, each a copy of its own, and leaves the others as they are", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const store = memoryStore();

      const added = await addSampleLeaveAttachments(db, store);

      const firstKey = await fileKeyOf(db, records.firstId);
      const secondKey = await fileKeyOf(db, records.secondId);
      expect(added).toBe(2);
      expect(firstKey).toMatch(/^leave-attachments\//);
      expect(secondKey).toMatch(/^leave-attachments\//);
      expect(firstKey).not.toBe(secondKey);
      expect(store.files.get(firstKey ?? "")).toEqual({
        bytes: samplePhotoBytes(),
        contentType: "image/jpeg",
      });
      expect(await fileKeyOf(db, records.sentId)).toBe(
        "leave-attachments/sudah-ada",
      );
      expect(await fileKeyOf(db, records.olderId)).toBeNull();
    });
  });

  it("adds nothing the second time", async () => {
    await inTestDatabase(async (db) => {
      await addRecords(db);
      const store = memoryStore();
      await addSampleLeaveAttachments(db, store);

      expect(await addSampleLeaveAttachments(db, store)).toBe(0);
      expect(store.files.size).toBe(2);
    });
  });
});

describe("sampleLeaveAttachmentsAdded", () => {
  it("keeps nothing and says so where the file storage settings are empty", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      const said = await sampleLeaveAttachmentsAdded(db, null);

      expect(said).toBe(
        "The file storage settings are empty; no sample leave picture is kept.",
      );
      expect(await fileKeyOf(db, records.firstId)).toBeNull();
    });
  });

  it("says how many pictures were added", async () => {
    await inTestDatabase(async (db) => {
      await addRecords(db);

      expect(await sampleLeaveAttachmentsAdded(db, memoryStore())).toBe(
        "Sample leave pictures added: 2.",
      );
    });
  });
});
