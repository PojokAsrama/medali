// Sample Tahun akademik of this file: 2922 to 2922.
// Sample NIMs of this file: 9937981200 to 9937981299.
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore, unreachableStore } from "@/files/memory-store";
import { openLeaveAttachment } from "./open-leave-attachment";
import { addTestResidents } from "./test-leave";
import { addTestActor } from "./test-records";
import { addApprovedLeave } from "./test-returns";

const inTestDatabase = withTestDatabase();

const PICTURE = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const KEY = "leave-attachments/uji-buka";

function accountOf(
  id: string,
  roles: AccountForAccess["roles"],
  more: Partial<AccountForAccess> = {},
): AccountForAccess {
  return { id, roles, studyProgramId: null, studentId: null, ...more };
}

async function addRecords(db: Database) {
  const [ani, bea] = await addTestResidents(
    db,
    2922,
    "Prodi Uji Buka Lampiran",
    ["9937981201", "9937981202"],
  );
  if (!ani || !bea) throw new Error("The residents were not added.");
  const manager = await addTestActor(db, "Pengelola Uji Buka Lampiran", [
    "dorm_manager",
  ]);
  const leaveId = await addApprovedLeave(
    db,
    ani.studentId,
    manager.id,
    { startsAt: "2922-10-13T09:00", endsAt: "2922-10-13T16:00" },
    {
      fileKey: KEY,
      fileName: "bukti-izin.jpg",
      fileContentType: "image/jpeg",
      fileSize: PICTURE.length,
    },
  );
  const olderId = await addApprovedLeave(db, ani.studentId, manager.id, {
    startsAt: "2922-10-14T09:00",
    endsAt: "2922-10-14T16:00",
  });
  const store = memoryStore();
  await store.put(KEY, { bytes: PICTURE, contentType: "image/jpeg" });
  return {
    ani: accountOf(ani.studentId, ["student"], { studentId: ani.studentId }),
    bea: accountOf(bea.studentId, ["student"], { studentId: bea.studentId }),
    leaveId,
    olderId,
    store,
  };
}

const OPENED = {
  ok: true,
  file: { name: "bukti-izin.jpg", contentType: "image/jpeg", bytes: PICTURE },
};

describe("openLeaveAttachment for the resident", () => {
  it("gives the picture to the resident who sent it", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId, store } = await addRecords(db);

      expect(await openLeaveAttachment(db, store, ani, leaveId)).toEqual(
        OPENED,
      );
    });
  });

  it("answers another student as if there were no picture", async () => {
    await inTestDatabase(async (db) => {
      const { bea, leaveId, store } = await addRecords(db);

      expect(await openLeaveAttachment(db, store, bea, leaveId)).toEqual({
        ok: false,
        refusal: "not-found",
      });
    });
  });

  it("refuses a visitor who is not signed in, and finds nothing for a request with no picture or a key that is no key", async () => {
    await inTestDatabase(async (db) => {
      const { ani, olderId, store } = await addRecords(db);

      const visitor = await openLeaveAttachment(db, store, null, olderId);
      const none = await openLeaveAttachment(db, store, ani, olderId);
      const odd = await openLeaveAttachment(db, store, ani, "../rahasia");
      const off = await openLeaveAttachment(db, null, ani, olderId);

      expect(visitor).toEqual({ ok: false, refusal: "not-signed-in" });
      expect(none).toEqual({ ok: false, refusal: "not-found" });
      expect(odd).toEqual({ ok: false, refusal: "not-found" });
      expect(off).toEqual({ ok: false, refusal: "not-found" });
    });
  });

  it("says to try again when the file storage cannot be reached", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId } = await addRecords(db);

      expect(
        await openLeaveAttachment(db, unreachableStore(), ani, leaveId),
      ).toEqual({ ok: false, refusal: "unreachable" });
    });
  });
});
