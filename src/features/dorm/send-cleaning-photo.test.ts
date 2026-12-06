// Sample Tahun akademik of this file: 7730 to 7730.
// Sample NIMs of this file: 9977200000 to 9977200099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { dormCleaningDuties, dormCleaningProofHours } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestStudent,
  placeTestResident,
} from "@/dorms/test-records";
import { memoryStore } from "@/files/memory-store";
import {
  BEFORE_PHOTO_FIRST,
  PROOF_DUTY_NOT_FOUND,
  PROOF_JUDGED,
  PROOF_NOT_ALLOWED,
  PROOF_NOT_TODAY,
  proofClosed,
  proofNotOpen,
  proofSentWords,
  TICK_NOT_RESIDENT,
} from "./cleaning-messages";
import { DEFAULT_PROOF_HOURS } from "./cleaning-proof-hours";
import { RETURN_PHOTO_FAULTS } from "./return-photo";
import {
  type SentCleaningPhoto,
  sendCleaningPhoto,
} from "./send-cleaning-photo";
import { judgedBy } from "./test-cleaning";
import {
  addProofSetting,
  photosOfDuty,
  testCleaningPhoto,
  ticksOf,
} from "./test-cleaning-proofs";
import { campusAt } from "./test-returns";

const inTestDatabase = withTestDatabase();

const DAY = "7730-10-13";
const MORNING = campusAt(`${DAY}T05:30`);

function setUp(db: Database) {
  return addProofSetting(
    db,
    7730,
    DAY,
    ["9977200001", "9977200002", "9977200003"],
    ["BK101", "BK102"],
  );
}

function sentOf(
  dutyId: string,
  side: "before" | "after",
  ticked: string[] = [],
): SentCleaningPhoto {
  return { dutyId, photoId: crypto.randomUUID(), side, ticked };
}

describe("sendCleaningPhoto", () => {
  it("keeps the photo before and the photo after at the server's time, with who sent them and who was ticked", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, dutyId } = await setUp(db);
      const store = memoryStore();
      const before = sentOf(dutyId, "before");
      const after = sentOf(dutyId, "after", [ani.studentId, bea.studentId]);

      expect(
        await sendCleaningPhoto(
          db,
          store,
          ani,
          before,
          testCleaningPhoto(),
          MORNING,
        ),
      ).toEqual({
        ok: true,
        value: proofSentWords("before", "13 Okt 7730, 05.30"),
      });
      const later = campusAt(`${DAY}T05:50`);
      expect(
        (
          await sendCleaningPhoto(
            db,
            store,
            bea,
            after,
            testCleaningPhoto("after"),
            later,
          )
        ).ok,
      ).toBe(true);

      const photos = await photosOfDuty(db, dutyId);
      expect(photos).toMatchObject([
        { id: before.photoId, side: "before", sentBy: ani.studentId },
        { id: after.photoId, side: "after", sentBy: bea.studentId },
      ]);
      expect(photos[0]?.sentAt).toEqual(MORNING);
      expect(photos[1]?.sentAt).toEqual(later);
      expect(photos[0]?.photoKey).toMatch(/^cleaning-photos\//);
      expect(await ticksOf(db, after.photoId)).toEqual(
        [ani.studentId, bea.studentId].sort(),
      );
      expect(store.files.size).toBe(2);
    });
  });

  it("refuses a photo after without a photo before, and keeps no file", async () => {
    await inTestDatabase(async (db) => {
      const { ani, dutyId } = await setUp(db);
      const store = memoryStore();

      const sent = await sendCleaningPhoto(
        db,
        store,
        ani,
        sentOf(dutyId, "after", [ani.studentId]),
        testCleaningPhoto("after"),
        MORNING,
      );

      expect(sent).toEqual(BEFORE_PHOTO_FIRST);
      expect(await photosOfDuty(db, dutyId)).toEqual([]);
      expect(store.files.size).toBe(0);
    });
  });

  it("replaces the earlier proof when a roommate sends again before the duty is judged", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, dutyId } = await setUp(db);
      const store = memoryStore();
      const send = (who: typeof ani, sent: SentCleaningPhoto) =>
        sendCleaningPhoto(
          db,
          store,
          who,
          sent,
          testCleaningPhoto(sent.side === "after" ? "after" : "before"),
          MORNING,
        );
      await send(ani, sentOf(dutyId, "before"));
      await send(ani, sentOf(dutyId, "after", [ani.studentId]));

      const again = sentOf(dutyId, "before");
      expect((await send(bea, again)).ok).toBe(true);

      const photos = await photosOfDuty(db, dutyId);
      expect(photos).toMatchObject([
        { id: again.photoId, side: "before", sentBy: bea.studentId },
      ]);
      expect([...store.files.keys()]).toEqual([photos[0]?.photoKey]);
    });
  });

  it("keeps a photo sent twice once, and answers both the same", async () => {
    await inTestDatabase(async (db) => {
      const { ani, dutyId } = await setUp(db);
      const store = memoryStore();
      const sent = sentOf(dutyId, "before");
      const send = () =>
        sendCleaningPhoto(db, store, ani, sent, testCleaningPhoto(), MORNING);

      const first = await send();
      const second = await send();

      expect(first).toEqual(second);
      expect(first.ok).toBe(true);
      expect(await photosOfDuty(db, dutyId)).toHaveLength(1);
      expect(store.files.size).toBe(1);
    });
  });

  it("refuses a resident of another room, as if the duty were not there", async () => {
    await inTestDatabase(async (db) => {
      const { cici, dutyId } = await setUp(db);
      const store = memoryStore();

      const sent = await sendCleaningPhoto(
        db,
        store,
        cici,
        sentOf(dutyId, "before"),
        testCleaningPhoto(),
        MORNING,
      );

      expect(sent).toEqual(PROOF_DUTY_NOT_FOUND);
      expect(store.files.size).toBe(0);
    });
  });

  it("refuses a tick of someone who does not live in the room", async () => {
    await inTestDatabase(async (db) => {
      const { ani, cici, dutyId } = await setUp(db);
      const store = memoryStore();
      await sendCleaningPhoto(
        db,
        store,
        ani,
        sentOf(dutyId, "before"),
        testCleaningPhoto(),
        MORNING,
      );

      const sent = await sendCleaningPhoto(
        db,
        store,
        ani,
        sentOf(dutyId, "after", [ani.studentId, cici.studentId]),
        testCleaningPhoto("after"),
        MORNING,
      );

      expect(sent).toEqual(TICK_NOT_RESIDENT);
      expect(await photosOfDuty(db, dutyId)).toHaveLength(1);
    });
  });

  it("refuses a tick of someone whose old place in the room is left behind", async () => {
    await inTestDatabase(async (db) => {
      const { ani, roomId, dutyId } = await setUp(db);
      const program = await addTestProgram(db, "Prodi Uji Bukti Lama 7730");
      // Past Tahapan Penanaman, a Reguler student no longer lives in the dorm.
      const former = await addTestStudent(db, program, {
        nim: "9977200004",
        name: "Mantan Penghuni Uji Bukti",
        cohortYear: 7729,
        semester: 3,
        stage: 2,
        semesterInStage: 1,
      });
      await placeTestResident(db, roomId, former);
      const store = memoryStore();
      await sendCleaningPhoto(
        db,
        store,
        ani,
        sentOf(dutyId, "before"),
        testCleaningPhoto(),
        MORNING,
      );

      const sent = await sendCleaningPhoto(
        db,
        store,
        ani,
        sentOf(dutyId, "after", [ani.studentId, former]),
        testCleaningPhoto("after"),
        MORNING,
      );

      expect(sent).toEqual(TICK_NOT_RESIDENT);
    });
  });

  it("refuses a proof on another day than the duty's", async () => {
    await inTestDatabase(async (db) => {
      const { ani, dutyId } = await setUp(db);

      const sent = await sendCleaningPhoto(
        db,
        memoryStore(),
        ani,
        sentOf(dutyId, "before"),
        testCleaningPhoto(),
        campusAt("7730-10-14T05:30"),
      );

      expect(sent).toEqual(PROOF_NOT_TODAY);
    });
  });

  it("takes a proof from 05.00 to 09.00 only, and keeps no file outside it", async () => {
    await inTestDatabase(async (db) => {
      const { ani, dutyId } = await setUp(db);
      const store = memoryStore();
      const send = (time: string) =>
        sendCleaningPhoto(
          db,
          store,
          ani,
          sentOf(dutyId, "before"),
          testCleaningPhoto(),
          campusAt(`${DAY}T${time}`),
        );

      expect(await send("04:59")).toEqual(proofNotOpen(DEFAULT_PROOF_HOURS));
      expect(await send("09:01")).toEqual(proofClosed(DEFAULT_PROOF_HOURS));
      expect(store.files.size).toBe(0);
      expect((await send("09:00")).ok).toBe(true);
    });
  });

  it("takes a proof within the hours set for the dorm on the duty's day, not those set for a later day", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager, dutyId } = await setUp(db);
      const set = { dorm: "cipta_bakti", setBy: manager.id } as const;
      await db.insert(dormCleaningProofHours).values([
        {
          ...set,
          startsOn: "7730-10-01",
          opensAt: "04:30",
          onTimeUntil: "05:00",
          closesAt: "07:00",
        },
        {
          ...set,
          startsOn: "7730-10-14",
          opensAt: "06:00",
          onTimeUntil: "07:00",
          closesAt: "10:00",
        },
      ]);
      const store = memoryStore();
      const send = (time: string) =>
        sendCleaningPhoto(
          db,
          store,
          ani,
          sentOf(dutyId, "before"),
          testCleaningPhoto(),
          campusAt(`${DAY}T${time}`),
        );
      const hours = {
        opensAt: "04:30",
        onTimeUntil: "05:00",
        closesAt: "07:00",
      };

      expect(await send("04:29")).toEqual(proofNotOpen(hours));
      expect(await send("07:01")).toEqual(proofClosed(hours));
      expect(store.files.size).toBe(0);
      expect((await send("04:30")).ok).toBe(true);
    });
  });

  it("refuses a proof once the duty is judged", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager, dutyId } = await setUp(db);
      await db
        .update(dormCleaningDuties)
        .set(judgedBy(manager.id, "met"))
        .where(eq(dormCleaningDuties.id, dutyId));

      const sent = await sendCleaningPhoto(
        db,
        memoryStore(),
        ani,
        sentOf(dutyId, "before"),
        testCleaningPhoto(),
        MORNING,
      );

      expect(sent).toEqual(PROOF_JUDGED);
    });
  });

  it("refuses a file that is not a photo, and a role without the right", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager, dutyId } = await setUp(db);
      const store = memoryStore();

      expect(
        await sendCleaningPhoto(
          db,
          store,
          ani,
          sentOf(dutyId, "before"),
          { name: "foto.jpg", bytes: new Uint8Array([1, 2, 3]) },
          MORNING,
        ),
      ).toEqual({ ok: false, error: RETURN_PHOTO_FAULTS["wrong-content"] });
      expect(
        await sendCleaningPhoto(
          db,
          store,
          manager,
          sentOf(dutyId, "before"),
          testCleaningPhoto(),
          MORNING,
        ),
      ).toEqual(PROOF_NOT_ALLOWED);
      expect(store.files.size).toBe(0);
    });
  });
});
