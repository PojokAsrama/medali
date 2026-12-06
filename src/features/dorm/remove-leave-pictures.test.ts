// Sample Tahun akademik of this file: 7730 to 7730.
// Sample NIMs of this file: 9990090000 to 9990090099.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import {
  type MemoryStore,
  memoryStore,
  unreachableStore,
} from "@/files/memory-store";
import { validateReturn, verifyReturn } from "./decide-return";
import { recordReturn } from "./record-return";
import { addTestResidents, leaveById } from "./test-leave";
import { addTestActor } from "./test-records";
import {
  addApprovedLeave,
  addTestDeparture,
  addTestReport,
  campusAt,
  departuresOf,
  ON_TIME_NOTE,
  reportsOf,
} from "./test-returns";

const inTestDatabase = withTestDatabase();

const NOW = campusAt("7730-10-13T20:00");

/** Keeps a made-up photo under each key. */
async function keepPhotos(store: MemoryStore, keys: (string | null)[]) {
  for (const key of keys) {
    if (key === null) continue;
    await store.put(key, {
      bytes: new Uint8Array([1]),
      contentType: "image/jpeg",
    });
  }
}

/**
 * Izin pesiar out from 09:00 to 16:00 on 13 October 7730, reported out
 * at 09:05, with a return report rejected at 15:30 and one sent at
 * `sentAt` that BAM - BPHK verified, every photo kept in the store.
 */
async function addRecords(db: Database, sentAt = "7730-10-13T15:50") {
  const [ani] = await addTestResidents(db, 7730, "Prodi Uji Hapus Foto", [
    "9990090001",
  ]);
  if (!ani) throw new Error("The resident was not added.");
  const manager = await addTestActor(db, "Pengelola Uji Hapus Foto", [
    "dorm_manager",
  ]);
  const bam = await addTestActor(db, "BAM Uji Hapus Foto", ["bam_bphk"]);
  const leaveId = await addApprovedLeave(db, ani.studentId, manager.id, {
    kind: "outing",
    startsAt: "7730-10-13T09:00",
    endsAt: "7730-10-13T16:00",
  });
  await addTestDeparture(db, leaveId, "7730-10-13T09:05");
  await addTestReport(db, leaveId, "7730-10-13T15:30", {
    status: "rejected",
    verifiedBy: bam.id,
    verifiedAt: campusAt("7730-10-13T15:35"),
    verifyNote: "Foto buram.",
  });
  const reportId = await addTestReport(db, leaveId, sentAt);
  await verifyReturn(db, bam, reportId, "verify", "");
  const store = memoryStore();
  const departures = await departuresOf(db, leaveId);
  const reports = await reportsOf(db, leaveId);
  await keepPhotos(
    store,
    [...departures, ...reports].map((each) => each.photoKey),
  );
  return { manager, bam, leaveId, reportId, store };
}

/** Every photo key of a leave that is still named, of leaving and of its returns. */
async function namedKeys(db: Database, leaveId: string) {
  const departures = await departuresOf(db, leaveId);
  const reports = await reportsOf(db, leaveId);
  return [...departures, ...reports]
    .map((each) => each.photoKey)
    .filter((key) => key !== null);
}

describe("the photos of a return", () => {
  it("are removed, with those of earlier rejected reports, once Pengelola validates an on-time return", async () => {
    await inTestDatabase(async (db) => {
      const { manager, leaveId, reportId, store } = await addRecords(db);
      expect(store.files.size).toBe(3);

      await validateReturn(
        db,
        store,
        manager,
        reportId,
        "validate",
        "",
        ON_TIME_NOTE,
      );

      expect(store.files.size).toBe(0);
      expect(await namedKeys(db, leaveId)).toEqual([]);
      const kept = await leaveById(db, leaveId);
      expect(kept?.status).toBe("completed");
      expect(kept?.photosRemovedAt).toBeInstanceOf(Date);
      const [departure] = await departuresOf(db, leaveId);
      expect(departure?.sentAt).toEqual(campusAt("7730-10-13T09:05"));
    });
  });

  it("stay when the validated return was late", async () => {
    await inTestDatabase(async (db) => {
      const { manager, leaveId, reportId, store } = await addRecords(
        db,
        "7730-10-13T16:12",
      );

      await validateReturn(
        db,
        store,
        manager,
        reportId,
        "validate",
        "",
        ON_TIME_NOTE,
      );

      expect(store.files.size).toBe(3);
      expect(await namedKeys(db, leaveId)).toHaveLength(3);
      expect((await leaveById(db, leaveId))?.photosRemovedAt).toBeNull();
    });
  });

  it("stay when Pengelola rejects the report", async () => {
    await inTestDatabase(async (db) => {
      const { manager, reportId, store } = await addRecords(db);

      await validateReturn(db, store, manager, reportId, "reject", "Buram.", {
        choice: "",
        text: "",
      });

      expect(store.files.size).toBe(3);
    });
  });

  it("are removed once staff record an on-time return, and stay for a late one", async () => {
    await inTestDatabase(async (db) => {
      const { bam, manager, leaveId, reportId, store } = await addRecords(db);
      await validateReturn(db, null, manager, reportId, "reject", "Buram.", {
        choice: "",
        text: "",
      });

      await recordReturn(
        db,
        store,
        bam,
        leaveId,
        "7730-10-13T17:00",
        ON_TIME_NOTE,
        NOW,
      );

      expect(store.files.size).toBe(3);
      expect((await leaveById(db, leaveId))?.photosRemovedAt).toBeNull();
    });
    await inTestDatabase(async (db) => {
      const { bam, manager, leaveId, reportId, store } = await addRecords(db);
      await validateReturn(db, null, manager, reportId, "reject", "Buram.", {
        choice: "",
        text: "",
      });

      await recordReturn(
        db,
        store,
        bam,
        leaveId,
        "7730-10-13T16:00",
        ON_TIME_NOTE,
        NOW,
      );

      expect(store.files.size).toBe(0);
      expect(await namedKeys(db, leaveId)).toEqual([]);
      expect((await leaveById(db, leaveId))?.photosRemovedAt).toBeInstanceOf(
        Date,
      );
    });
  });

  it("are marked to go at the next start when the file storage does not answer, and the return is still saved", async () => {
    await inTestDatabase(async (db) => {
      const { manager, leaveId, reportId } = await addRecords(db);

      const validated = await validateReturn(
        db,
        unreachableStore(),
        manager,
        reportId,
        "validate",
        "",
        ON_TIME_NOTE,
      );

      expect(validated).toEqual({ ok: true, value: "validated" });
      const kept = await leaveById(db, leaveId);
      expect(kept?.status).toBe("completed");
      expect(kept?.photosRemovedAt).toBeInstanceOf(Date);
      expect(await namedKeys(db, leaveId)).toHaveLength(3);
    });
  });
});
