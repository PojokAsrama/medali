// Sample Tahun akademik of this file: 7731 to 7731.
// Sample NIMs of this file: 9977210000 to 9977210099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { type AccountForAccess, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { dormCleaningPhotos, studyPrograms } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram } from "@/dorms/test-records";
import { memoryStore } from "@/files/memory-store";
import { readProofs } from "./cleaning-proof-store";
import { openCleaningPhoto } from "./open-cleaning-photo";
import { sendCleaningPhoto } from "./send-cleaning-photo";
import { addProofSetting, testCleaningPhoto } from "./test-cleaning-proofs";
import { addTestActor } from "./test-records";
import { campusAt } from "./test-returns";

const inTestDatabase = withTestDatabase();

const DAY = "7731-10-13";

function accountOf(
  id: string,
  roles: AccountForAccess["roles"],
  more: Partial<AccountForAccess> = {},
): AccountForAccess {
  return { id, roles, studyProgramId: null, studentId: null, ...more };
}

/** What the address of a photo passes on for an account that sees cleaning photos. */
function seenBy(account: AccountForAccess) {
  return visibleTo(rowLimitForAction(account, "view_dorm_cleaning_photos"));
}

/** A photo before of the duty, sent by Ani, and the store that keeps it. */
async function addRecords(db: Database) {
  const setting = await addProofSetting(
    db,
    7731,
    DAY,
    ["9977210001", "9977210002", "9977210003"],
    ["BK201", "BK202"],
  );
  const store = memoryStore();
  const photoId = crypto.randomUUID();
  await sendCleaningPhoto(
    db,
    store,
    setting.ani,
    { dutyId: setting.dutyId, photoId, side: "before", ticked: [] },
    testCleaningPhoto(),
    campusAt(`${DAY}T05:30`),
  );
  return { ...setting, store, photoId };
}

function residentAccount(studentId: string): AccountForAccess {
  return accountOf(crypto.randomUUID(), ["student"], { studentId });
}

describe("openCleaningPhoto", () => {
  it("opens the photo for each resident of the room, and for staff who may see cleaning photos", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, store, photoId } = await addRecords(db);
      const staff = await addTestActor(db, "Staf Uji Foto Bersih", [
        "bam_household",
      ]);
      const household = accountOf(staff.id, ["bam_household"]);

      for (const [account, visible] of [
        [residentAccount(ani.studentId), null],
        [residentAccount(bea.studentId), null],
        [household, seenBy(household)],
      ] as const) {
        const opened = await openCleaningPhoto(
          db,
          store,
          account,
          visible,
          photoId,
          DAY,
        );
        expect(opened.ok).toBe(true);
      }
    });
  });

  it("answers a resident of another room as if the photo were not there", async () => {
    await inTestDatabase(async (db) => {
      const { cici, store, photoId } = await addRecords(db);

      const opened = await openCleaningPhoto(
        db,
        store,
        residentAccount(cici.studentId),
        null,
        photoId,
        DAY,
      );

      expect(opened).toEqual({ ok: false, refusal: "not-found" });
    });
  });

  it("refuses a role without the right, and someone not signed in", async () => {
    await inTestDatabase(async (db) => {
      const { store, photoId } = await addRecords(db);
      const ki = await addTestActor(db, "BAM KI Uji Foto Bersih", [
        "bam_compliance",
      ]);

      expect(
        await openCleaningPhoto(
          db,
          store,
          accountOf(ki.id, ["bam_compliance"]),
          null,
          photoId,
          DAY,
        ),
      ).toEqual({ ok: false, refusal: "not-allowed" });
      expect(
        await openCleaningPhoto(db, store, null, null, photoId, DAY),
      ).toEqual({ ok: false, refusal: "not-signed-in" });
    });
  });

  it("shows Ketua Program Studi only the photos of senders of their own program", async () => {
    await inTestDatabase(async (db) => {
      const { store, photoId } = await addRecords(db);
      const otherProgram = await addTestProgram(db, "UJIBERSIHLAIN");
      const head = await addTestActor(db, "Kaprodi Uji Foto Bersih", [
        "head_of_program",
      ]);
      const [own] = await db
        .select({ id: studyPrograms.id })
        .from(studyPrograms)
        .where(eq(studyPrograms.name, "Prodi Uji Bukti 7731"));
      if (!own) throw new Error("The program was not found.");
      const open = (studyProgramId: number) => {
        const account = accountOf(head.id, ["head_of_program"], {
          studyProgramId,
        });
        return openCleaningPhoto(
          db,
          store,
          account,
          seenBy(account),
          photoId,
          DAY,
        );
      };

      expect((await open(own.id)).ok).toBe(true);
      expect(await open(otherProgram)).toEqual({
        ok: false,
        refusal: "not-found",
      });
    });
  });

  it("tells Ketua Program Studi of another program that a proof was sent, without the sender's name or picture", async () => {
    await inTestDatabase(async (db) => {
      const { dutyId } = await addRecords(db);
      const otherProgram = await addTestProgram(db, "UJIBERSIHLAIN2");
      const head = accountOf(crypto.randomUUID(), ["head_of_program"], {
        studyProgramId: otherProgram,
      });

      const proofs = await readProofs(db, [dutyId], seenBy(head));

      expect(proofs.get(dutyId)?.before).toMatchObject({
        senderName: "",
        hasPhoto: false,
        isVisible: false,
        sentAt: campusAt(`${DAY}T05:30`),
      });
    });
  });

  it("never serves a photo removed as old proof", async () => {
    await inTestDatabase(async (db) => {
      const { ani, store, photoId } = await addRecords(db);
      await db
        .update(dormCleaningPhotos)
        .set({ fileRemovedAt: new Date() })
        .where(eq(dormCleaningPhotos.id, photoId));

      const opened = await openCleaningPhoto(
        db,
        store,
        residentAccount(ani.studentId),
        null,
        photoId,
        DAY,
      );

      expect(opened).toEqual({ ok: false, refusal: "not-found" });
    });
  });
});
