import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  dormActivities,
  dormActivityVersions,
  dormViolationTypes,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { listRoutines } from "./activity-lists";
import { ACTIVITIES_NOT_ALLOWED, TYPE_NOT_ON_LIST } from "./activity-messages";
import { addActivity } from "./add-activity";
import { changeActivity } from "./change-activity";
import { readDailyActivities } from "./daily-activities";
import { readOfferedTypes } from "./offered-types";
import { NEW_ACTIVITY_ID, SENT_ROUTINE, versionsOf } from "./test-activities";
import { addTestActor } from "./test-records";
import { addTestType } from "./test-violations";

const inTestDatabase = withTestDatabase();

const TODAY = "2026-10-14";
const YESTERDAY = "2026-10-13";

/** An activity filled by floor, with a type for Telat and one for Tidak hadir. */
async function sentWithTypes(db: Database) {
  const lateTypeId = await addTestType(db, "Terlambat uji kegiatan", 1);
  const absentTypeId = await addTestType(db, "Tidak hadir uji kegiatan", 5);
  return {
    ...SENT_ROUTINE,
    byFloorCommanders: true,
    lateTypeId,
    absentTypeId,
  };
}

async function switchOff(db: Database, typeId: string): Promise<void> {
  await db
    .update(dormViolationTypes)
    .set({ active: false })
    .where(eq(dormViolationTypes.id, typeId));
}

describe("the violation types of an activity", () => {
  it.each(["dorm_manager", "bam_bphk"] as RoleId[])(
    "are kept for %s, who adds the activity with them",
    async (role) => {
      await inTestDatabase(async (db) => {
        const actor = await addTestActor(db, "Pengelola Jenis", [role]);
        const sent = await sentWithTypes(db);
        const { lateTypeId, absentTypeId } = sent;

        const added = await addActivity(db, actor, NEW_ACTIVITY_ID, sent);
        const again = await addActivity(db, actor, NEW_ACTIVITY_ID, sent);

        expect(added).toMatchObject({
          ok: true,
          value: { lateTypeId, absentTypeId },
        });
        expect(again).toEqual(added);
        const [shown] = await readDailyActivities(db, TODAY);
        expect(shown).toMatchObject({ lateTypeId, absentTypeId });
      });
    },
  );

  it.each(["bam_compliance", "head_of_unit", "student"] as RoleId[])(
    "are refused from %s, who may not edit the activities",
    async (role) => {
      await inTestDatabase(async (db) => {
        const actor = await addTestActor(db, "Bukan Pengelola Jenis", [role]);
        const sent = await sentWithTypes(db);

        expect(await addActivity(db, actor, NEW_ACTIVITY_ID, sent)).toEqual(
          ACTIVITIES_NOT_ALLOWED,
        );
        expect(await db.select().from(dormActivities)).toEqual([]);
      });
    },
  );

  it("refuse a type that is off or not in the list, and save nothing", async () => {
    await inTestDatabase(async (db) => {
      const actor = await addTestActor(db, "Pengelola Nonaktif", [
        "dorm_manager",
      ]);
      const sent = await sentWithTypes(db);
      await switchOff(db, sent.absentTypeId);

      for (const wrong of [
        sent,
        { ...sent, absentTypeId: "", lateTypeId: crypto.randomUUID() },
      ]) {
        const added = await addActivity(db, actor, NEW_ACTIVITY_ID, wrong);
        expect(added).toEqual(TYPE_NOT_ON_LIST);
      }
      expect(await db.select().from(dormActivityVersions)).toEqual([]);
    });
  });

  it("change from today on, and leave the days before today without them", async () => {
    await inTestDatabase(async (db) => {
      const actor = await addTestActor(db, "BPHK Ubah Jenis", ["bam_bphk"]);
      const sent = await sentWithTypes(db);
      const without = { ...sent, lateTypeId: "", absentTypeId: "" };
      await addActivity(db, actor, NEW_ACTIVITY_ID, without);
      const [before] = await listRoutines(db);

      const changed = await changeActivity(
        db,
        actor,
        NEW_ACTIVITY_ID,
        before?.version ?? "",
        sent,
        TODAY,
      );

      expect(changed.ok).toBe(true);
      const [yesterday] = await readDailyActivities(db, YESTERDAY);
      const [today] = await readDailyActivities(db, TODAY);
      expect(yesterday).toMatchObject({ lateTypeId: null, absentTypeId: null });
      expect(today).toMatchObject({
        lateTypeId: sent.lateTypeId,
        absentTypeId: sent.absentTypeId,
      });
    });
  });

  it("refuse a change to a type that is off, and keep the activity as it was", async () => {
    await inTestDatabase(async (db) => {
      const actor = await addTestActor(db, "Pengelola Ubah Jenis", [
        "dorm_manager",
      ]);
      const sent = await sentWithTypes(db);
      await addActivity(db, actor, NEW_ACTIVITY_ID, {
        ...sent,
        absentTypeId: "",
      });
      const [before] = await listRoutines(db);
      await switchOff(db, sent.absentTypeId);

      const changed = await changeActivity(
        db,
        actor,
        NEW_ACTIVITY_ID,
        before?.version ?? "",
        sent,
        TODAY,
      );

      expect(changed).toEqual(TYPE_NOT_ON_LIST);
      const [version, ...more] = await versionsOf(db, NEW_ACTIVITY_ID);
      expect(more).toEqual([]);
      expect(version?.absentTypeId).toBeNull();
    });
  });

  it("offer the form only the types that are on, with their names and points", async () => {
    await inTestDatabase(async (db) => {
      const off = await addTestType(db, "Nonaktif uji kegiatan", 3);
      const on = await addTestType(db, "Aktif uji kegiatan", 7);
      await switchOff(db, off);

      const offered = await readOfferedTypes(db);

      expect(offered.some((type) => type.id === off)).toBe(false);
      expect(offered).toContainEqual({
        id: on,
        name: "Aktif uji kegiatan",
        points: 7,
      });
    });
  });
});
