// Sample Tahun akademik of this file: 7611 to 7611.
// Sample NIMs of this file: 9976110000 to 9976110099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { type AccountForAccess, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { dormLeaves, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { memoryStore } from "@/files/memory-store";
import { leaveDeparturePhotoReach } from "./leave-reach";
import { openDeparturePhoto } from "./open-departure-photo";
import { openReturnPhoto } from "./open-return-photo";
import { addTestResidents } from "./test-leave";
import { addTestActor } from "./test-records";
import { addApprovedLeave, addTestDeparture } from "./test-returns";

const inTestDatabase = withTestDatabase();

const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 4, 5, 6]);

function accountOf(
  id: string,
  roles: AccountForAccess["roles"],
  more: Partial<AccountForAccess> = {},
): AccountForAccess {
  return { id, roles, studyProgramId: null, studentId: null, ...more };
}

/** What the address of a photo passes on for an account that sees dorm leave. */
function seenBy(account: AccountForAccess) {
  return visibleTo(rowLimitForAction(account, "view_dorm_leave"));
}

async function addRecords(db: Database) {
  const [ani, bea] = await addTestResidents(db, 7611, "Prodi Uji Foto Keluar", [
    "9976110001",
    "9976110002",
  ]);
  if (!ani || !bea) throw new Error("The residents were not added.");
  const manager = await addTestActor(db, "Pengelola Uji Foto Keluar", [
    "dorm_manager",
  ]);
  const leaveId = await addApprovedLeave(db, ani.studentId, manager.id, {
    startsAt: "7611-10-13T09:00",
    endsAt: "7611-10-13T16:00",
  });
  const reportId = await addTestDeparture(db, leaveId, "7611-10-13T09:05");
  const store = memoryStore();
  await store.put(`departure-photos/${reportId}`, {
    bytes: PHOTO,
    contentType: "image/jpeg",
  });
  const otherProgram = await addTestProgram(db, "UJIKELUARLAIN");
  // A student of another program, so its head sees none of Ani's leave.
  await addTestStudent(db, otherProgram, {
    nim: "9976110003",
    name: "Mahasiswa Uji Prodi Lain Keluar",
  });
  const [own] = await db
    .select({ studyProgramId: students.studyProgramId })
    .from(students)
    .where(eq(students.id, ani.studentId));
  if (!own) throw new Error("The student was not read.");
  return {
    ani: accountOf(ani.studentId, ["student"], { studentId: ani.studentId }),
    bea: accountOf(bea.studentId, ["student"], { studentId: bea.studentId }),
    manager: accountOf(manager.id, ["dorm_manager"]),
    bam: accountOf("bam", ["bam_bphk"]),
    ownHead: accountOf("kp-own", ["head_of_program"], {
      studyProgramId: own.studyProgramId,
    }),
    otherHead: accountOf("kp-other", ["head_of_program"], {
      studyProgramId: otherProgram,
    }),
    mentor: accountOf("mentor", ["mentor"]),
    leaveId,
    reportId,
    store,
  };
}

describe("openDeparturePhoto", () => {
  it("gives the photo to the resident who sent it, and to staff who see that leave", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { reportId, store } = records;

      const own = await openDeparturePhoto(
        db,
        store,
        records.ani,
        null,
        reportId,
      );
      const opened = [own];
      for (const staff of [records.manager, records.bam, records.ownHead]) {
        opened.push(
          await openDeparturePhoto(db, store, staff, seenBy(staff), reportId),
        );
      }

      for (const each of opened) {
        expect(each).toEqual({
          ok: true,
          file: {
            name: "foto-lapor-keluar.jpg",
            contentType: "image/jpeg",
            bytes: PHOTO,
          },
        });
      }
    });
  });

  it("answers another resident and Ketua Program Studi of another program as if there were no photo", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { reportId, store } = records;

      const other = await openDeparturePhoto(
        db,
        store,
        records.bea,
        null,
        reportId,
      );
      const head = await openDeparturePhoto(
        db,
        store,
        records.otherHead,
        seenBy(records.otherHead),
        reportId,
      );

      expect(other).toEqual({ ok: false, refusal: "not-found" });
      expect(head).toEqual({ ok: false, refusal: "not-found" });
    });
  });

  it("refuses a role that sees no dorm leave, and a visitor who is not signed in", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { reportId, store } = records;

      expect(
        await openDeparturePhoto(db, store, records.mentor, null, reportId),
      ).toEqual({ ok: false, refusal: "not-allowed" });
      expect(await openDeparturePhoto(db, store, null, null, reportId)).toEqual(
        { ok: false, refusal: "not-signed-in" },
      );
    });
  });

  it("opens no departure photo by the address of a return photo", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { reportId, store } = records;

      expect(
        await openReturnPhoto(db, store, records.ani, null, reportId),
      ).toEqual({ ok: false, refusal: "not-found" });
    });
  });

  it("gives BAM - KI the photo of a leave with no report of a return yet", async () => {
    await inTestDatabase(async (db) => {
      const { reportId, store } = await addRecords(db);
      const ki = accountOf("ki", ["bam_compliance"]);

      expect(
        await openDeparturePhoto(
          db,
          store,
          ki,
          leaveDeparturePhotoReach(ki),
          reportId,
        ),
      ).toMatchObject({ ok: true, file: { name: "foto-lapor-keluar.jpg" } });
    });
  });

  it("answers BAM - KI as if there were no photo when its leave is of a removed student", async () => {
    await inTestDatabase(async (db) => {
      const { ani, reportId, store } = await addRecords(db);
      await db
        .update(students)
        .set({ deletedAt: new Date() })
        .where(eq(students.id, ani.id));
      const ki = accountOf("ki", ["bam_compliance"]);

      expect(
        await openDeparturePhoto(
          db,
          store,
          ki,
          leaveDeparturePhotoReach(ki),
          reportId,
        ),
      ).toEqual({ ok: false, refusal: "not-found" });
    });
  });

  it("still gives a resident who is also BAM - KI the photo of their own leave with no report of a return", async () => {
    await inTestDatabase(async (db) => {
      const { ani, reportId, store } = await addRecords(db);
      const aniKi = {
        ...ani,
        roles: [...ani.roles, "bam_compliance" as const],
      };

      expect(
        await openDeparturePhoto(
          db,
          store,
          aniKi,
          leaveDeparturePhotoReach(aniKi),
          reportId,
        ),
      ).toMatchObject({ ok: true });
    });
  });

  it("says the photo was removed once the photos of its leave were removed", async () => {
    await inTestDatabase(async (db) => {
      const { ani, leaveId, reportId, store } = await addRecords(db);
      await db
        .update(dormLeaves)
        .set({ photosRemovedAt: new Date() })
        .where(eq(dormLeaves.id, leaveId));

      expect(await openDeparturePhoto(db, store, ani, null, reportId)).toEqual({
        ok: false,
        refusal: "removed",
      });
    });
  });
});
