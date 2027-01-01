// Sample Tahun akademik of this file: 7644 to 7644.
// Sample NIMs of this file: 9990096800 to 9990096899.
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/db/connect";
import { dormFloorAttendanceSwitches, dormRooms } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { PROOF_NOT_ALLOWED } from "./cleaning-messages";
import { readOwnCleaning } from "./cleaning-resident";
import { readTodayProofs } from "./cleaning-today-proof";
import { openCleaningPhoto } from "./open-cleaning-photo";
import { sendCleaningPhoto } from "./send-cleaning-photo";
import { addProofSetting, testCleaningPhoto } from "./test-cleaning-proofs";
import { campusAt } from "./test-returns";

// The switch matters only while cleaning is paused for students.
vi.mock("@/auth/roles", async (original) => ({
  ...(await original<typeof import("@/auth/roles")>()),
  ACTIONS_PAUSED: true,
}));

const inTestDatabase = withTestDatabase();

const DAY = "7644-10-13";

/** What a resident of a room with a duty today may do, while paused. */
async function tries(db: Database, setting: Setting) {
  const { ani, dutyId } = setting;
  const store = memoryStore();
  const photoId = crypto.randomUUID();
  const sent = await sendCleaningPhoto(
    db,
    store,
    ani,
    { dutyId, photoId, side: "before", ticked: [] },
    testCleaningPhoto(),
    campusAt(`${DAY}T05:30`),
  );
  const account = { ...ani, id: crypto.randomUUID(), studyProgramId: null };
  return {
    sees: (await readOwnCleaning(db, ani, DAY)).kind,
    isAsked: (await readTodayProofs(db, ani, DAY)) !== null,
    sent,
    opened: await openCleaningPhoto(db, store, account, null, photoId, DAY),
  };
}

type Setting = Awaited<ReturnType<typeof addProofSetting>>;

describe("cleaning while it is paused for students", () => {
  it("is open to the residents of a floor that is on, and refused on one that is off", async () => {
    await inTestDatabase(async (db) => {
      const setting = await addProofSetting(
        db,
        7644,
        DAY,
        ["9990096801", "9990096802", "9990096803"],
        ["PU211", "PU212"],
      );
      await db
        .update(dormRooms)
        .set({ floor: 2 })
        .where(eq(dormRooms.id, setting.roomId));

      const off = await tries(db, setting);
      expect(off).toMatchObject({ sees: "refused", isAsked: false });
      expect(off.sent).toEqual(PROOF_NOT_ALLOWED);
      expect(off.opened).toEqual({ ok: false, refusal: "not-allowed" });

      const on = {
        dorm: "cipta_bakti" as const,
        floor: 2,
        changedBy: setting.manager.id,
      };
      await db.insert(dormFloorAttendanceSwitches).values({
        ...on,
        opensOn: "7644-10-14",
        changedAt: campusAt("7644-10-12T08:00"),
      });
      expect((await tries(db, setting)).sent).toEqual(PROOF_NOT_ALLOWED);

      await db.insert(dormFloorAttendanceSwitches).values({
        ...on,
        opensOn: DAY,
        changedAt: campusAt("7644-10-12T09:00"),
      });
      const open = await tries(db, setting);
      expect(open).toMatchObject({ sees: "shown", isAsked: true });
      expect(open.sent.ok).toBe(true);
      expect(open.opened.ok).toBe(true);
    });
  });
});
