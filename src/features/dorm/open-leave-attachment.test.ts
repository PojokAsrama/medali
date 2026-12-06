// Sample Tahun akademik of this file: 2922 to 2922.
// Sample NIMs of this file: 9937981200 to 9937981299.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { dormLeaves, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { memoryStore, unreachableStore } from "@/files/memory-store";
import { leaveAttachmentReach } from "./leave-reach";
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
  const otherProgram = await addTestProgram(db, "UJILAMPIRANLAIN");
  // A student of another program, so its head sees none of Ani's leave.
  await addTestStudent(db, otherProgram, {
    nim: "9937981203",
    name: "Mahasiswa Uji Prodi Lain",
  });
  const [own] = await db
    .select({ studyProgramId: students.studyProgramId })
    .from(students)
    .where(eq(students.id, ani.studentId));
  if (!own) throw new Error("The student was not read.");
  return {
    manager: accountOf(manager.id, ["dorm_manager"]),
    staff: [
      accountOf("bam", ["bam_bphk"]),
      accountOf("unit", ["head_of_unit"]),
      accountOf("director", ["director"]),
      accountOf("kp-own", ["head_of_program"], {
        studyProgramId: own.studyProgramId,
      }),
    ],
    otherHead: accountOf("kp-other", ["head_of_program"], {
      studyProgramId: otherProgram,
    }),
    mentor: accountOf("mentor", ["mentor"]),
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

      expect(await openLeaveAttachment(db, store, ani, null, leaveId)).toEqual(
        OPENED,
      );
    });
  });

  it("answers another student as if there were no picture", async () => {
    await inTestDatabase(async (db) => {
      const { bea, leaveId, store } = await addRecords(db);

      expect(await openLeaveAttachment(db, store, bea, null, leaveId)).toEqual({
        ok: false,
        refusal: "not-found",
      });
    });
  });

  it("refuses a visitor who is not signed in, and finds nothing for a request with no picture or a key that is no key", async () => {
    await inTestDatabase(async (db) => {
      const { ani, olderId, store } = await addRecords(db);

      const visitor = await openLeaveAttachment(db, store, null, null, olderId);
      const none = await openLeaveAttachment(db, store, ani, null, olderId);
      const odd = await openLeaveAttachment(db, store, ani, null, "../rahasia");
      const off = await openLeaveAttachment(db, null, ani, null, olderId);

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
        await openLeaveAttachment(db, unreachableStore(), ani, null, leaveId),
      ).toEqual({ ok: false, refusal: "unreachable" });
    });
  });
});

/** What the address of a picture passes on for an account. */
function seenBy(account: AccountForAccess) {
  return leaveAttachmentReach(account);
}

describe("openLeaveAttachment for staff", () => {
  it("gives the picture to Pengelola Asrama and to the roles that read the requests, Ketua Program Studi of the student's own program among them", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { leaveId, store } = records;

      for (const account of [records.manager, ...records.staff]) {
        const opened = await openLeaveAttachment(
          db,
          store,
          account,
          seenBy(account),
          leaveId,
        );
        expect(opened).toEqual(OPENED);
      }
    });
  });

  it("answers Ketua Program Studi of another program as if there were no picture", async () => {
    await inTestDatabase(async (db) => {
      const { otherHead, leaveId, store } = await addRecords(db);

      const opened = await openLeaveAttachment(
        db,
        store,
        otherHead,
        seenBy(otherHead),
        leaveId,
      );

      expect(opened).toEqual({ ok: false, refusal: "not-found" });
    });
  });

  it("refuses a role without the right to see the requests", async () => {
    await inTestDatabase(async (db) => {
      const { mentor, leaveId, store } = await addRecords(db);

      const opened = await openLeaveAttachment(
        db,
        store,
        mentor,
        null,
        leaveId,
      );

      expect(opened).toEqual({ ok: false, refusal: "not-allowed" });
    });
  });
});

describe("openLeaveAttachment for BAM - KI", () => {
  async function addWaiting(
    db: Database,
    studentId: string,
    deciderId: string,
  ) {
    return addApprovedLeave(
      db,
      studentId,
      deciderId,
      { startsAt: "2922-10-20T09:00", endsAt: "2922-10-20T16:00" },
      {
        status: "submitted",
        decidedBy: null,
        decidedAt: null,
        fileKey: KEY,
        fileName: "bukti-izin.jpg",
        fileContentType: "image/jpeg",
        fileSize: PICTURE.length,
      },
    );
  }

  it("gives the picture of a request that waits", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager, leaveId, store } = await addRecords(db);
      await db.delete(dormLeaves).where(eq(dormLeaves.id, leaveId));
      const waitingId = await addWaiting(db, ani.id, manager.id);
      const compliance = accountOf("ki", ["bam_compliance"]);

      expect(
        await openLeaveAttachment(
          db,
          store,
          compliance,
          seenBy(compliance),
          waitingId,
        ),
      ).toEqual(OPENED);
    });
  });

  it("answers a request that no longer waits as if there were no picture", async () => {
    await inTestDatabase(async (db) => {
      const { leaveId, store } = await addRecords(db);
      const compliance = accountOf("ki", ["bam_compliance"]);

      expect(
        await openLeaveAttachment(
          db,
          store,
          compliance,
          seenBy(compliance),
          leaveId,
        ),
      ).toEqual({ ok: false, refusal: "not-found" });
    });
  });

  it("still gives a resident who is also BAM - KI the picture of their own request that no longer waits", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId, store } = await addRecords(db);
      const herself = accountOf(ani.id, ["bam_compliance", "student"], {
        studentId: ani.studentId,
      });

      expect(
        await openLeaveAttachment(db, store, herself, seenBy(herself), leaveId),
      ).toEqual(OPENED);
    });
  });
});

describe("openLeaveAttachment for BAM - Kesehatan", () => {
  const health = accountOf("kesehatan", ["bam_health"]);

  it("gives the picture of Izin khusus for Sakit atau berobat, also once it no longer waits", async () => {
    await inTestDatabase(async (db) => {
      const { leaveId, store } = await addRecords(db);
      await db
        .update(dormLeaves)
        .set({ specialReason: "sick" })
        .where(eq(dormLeaves.id, leaveId));

      expect(
        await openLeaveAttachment(db, store, health, seenBy(health), leaveId),
      ).toEqual(OPENED);
    });
  });

  it("answers the picture of any other request as if there were none", async () => {
    await inTestDatabase(async (db) => {
      const { leaveId, store } = await addRecords(db);

      expect(
        await openLeaveAttachment(db, store, health, seenBy(health), leaveId),
      ).toEqual({ ok: false, refusal: "not-found" });
    });
  });
});

describe("openLeaveAttachment once the picture was removed", () => {
  it("says the picture was removed, to the resident and to staff", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager, leaveId, store } = await addRecords(db);
      await db
        .update(dormLeaves)
        .set({ fileRemovedAt: new Date(), fileKey: null })
        .where(eq(dormLeaves.id, leaveId));

      expect(await openLeaveAttachment(db, store, ani, null, leaveId)).toEqual({
        ok: false,
        refusal: "removed",
      });
      expect(
        await openLeaveAttachment(db, store, manager, seenBy(manager), leaveId),
      ).toEqual({ ok: false, refusal: "removed" });
    });
  });
});
