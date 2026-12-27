import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormActivities, dormScheduleUploads } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { ACTIVITIES_NOT_ALLOWED } from "./activity-messages";
import { readDailyActivities } from "./daily-activities";
import {
  NO_ACTIVITY_TO_SAVE,
  SCHEDULE_ALREADY_SENT,
  saveScheduleFile,
} from "./save-schedule-file";
import { previewScheduleFile } from "./schedule-file-check";
import { readScheduleUploads } from "./schedule-uploads";
import {
  addTestActivity,
  daysOffOf,
  storedActivity,
  versionsOf,
} from "./test-activities";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 14 October 2026, a Wednesday.
const NOW = new Date("2026-10-14T03:00:00Z");
const TODAY = "2026-10-14";
const YESTERDAY = "2026-10-13";
const FIRST_KEY = "7b1f0c7e-52a4-4a0c-9a55-0d6f4b0c1a01";
const SECOND_KEY = "7b1f0c7e-52a4-4a0c-9a55-0d6f4b0c1a02";
const TITLES =
  "kode_kegiatan,nama,kategori,hari,mulai,selesai,lokasi,agama,berlaku_mulai,berlaku_sampai,tanpa_kegiatan";

function fileOf(...rows: string[]) {
  return {
    name: "jadwal-uji.csv",
    bytes: new TextEncoder().encode([TITLES, ...rows].join("\n")),
  };
}

const APEL =
  "unggah_apel,Apel Unggah Uji,Apel,,05:30,06:15,Lapangan uji,,2026-08-01,,2026-10-20";
const SENAM =
  "unggah_senam,Senam Unggah Uji,Olahraga,3;6,16:00,17:00,,Islam,2026-08-01,,";

async function manager(db: Database, role: RoleId = "dorm_manager") {
  return addTestActor(db, "Pengelola Uji Unggah", [role]);
}

/** The id of the activity with a code of BAM. */
async function idOf(db: Database, bamCode: string): Promise<string> {
  const [activity] = await db
    .select({ id: dormActivities.id })
    .from(dormActivities)
    .where(eq(dormActivities.bamCode, bamCode));
  if (!activity) throw new Error("There is no activity with the code.");
  return activity.id;
}

/** The names of the activities of this file on a day, by their first hour. */
async function namesOn(db: Database, day: string): Promise<string[]> {
  const rows = await readDailyActivities(db, day);
  return rows.map((row) => row.name).filter((name) => /Unggah/.test(name));
}

describe("saveScheduleFile", () => {
  it.each(["dorm_manager", "bam_bphk", "bam_kabid_sisfo"] as RoleId[])(
    "lets %s add the activities of a file from today on, with their codes, and keeps who, when and how many",
    async (role) => {
      await inTestDatabase(async (db) => {
        const actor = await manager(db, role);
        const file = fileOf(APEL, SENAM);

        const saved = await saveScheduleFile(db, actor, FIRST_KEY, file, NOW);

        expect(saved).toEqual({ ok: true, value: { added: 2, changed: 0 } });
        expect(await namesOn(db, TODAY)).toEqual([
          "Apel Unggah Uji",
          "Senam Unggah Uji",
        ]);
        expect(await namesOn(db, "2026-10-20")).toEqual([]);
        expect(await namesOn(db, YESTERDAY)).toEqual([]);
        const [version] = await versionsOf(db, await idOf(db, "unggah_senam"));
        expect(version).toMatchObject({
          shownFrom: TODAY,
          pattern: "weekly",
          weekdays: [3, 6],
          religions: ["islam"],
          audience: "dana_rakca_and_cipta_bakti",
          organiser: "bam",
          isRequired: true,
          byFloorCommanders: false,
        });
        const history = await readScheduleUploads(db, 1);
        expect(history.rows[0]).toEqual({
          id: FIRST_KEY,
          fileName: "jadwal-uji.csv",
          enteredBy: "Pengelola Uji Unggah",
          enteredAt: NOW,
          added: 2,
          changed: 0,
        });
      });
    },
  );

  it("finds everything the same when the file is sent again, and saves nothing", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const file = fileOf(APEL, SENAM);
      await saveScheduleFile(db, actor, FIRST_KEY, file, NOW);

      const preview = await previewScheduleFile(db, actor, file, TODAY);

      expect(preview).toMatchObject({
        ok: true,
        value: { ready: 0, counts: { same: 2 } },
      });
      expect(await saveScheduleFile(db, actor, SECOND_KEY, file, NOW)).toEqual(
        NO_ACTIVITY_TO_SAVE,
      );
    });
  });

  it("changes an activity from today on, and the days gone by keep what they showed", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id, {
        versions: [{ name: "Apel Unggah Uji", audience: "women" }],
        daysOff: ["2026-10-01", "2026-10-21"],
      });
      const later = APEL.replace("05:30,06:15", "06:00,06:45");
      const file = fileOf(later);

      const saved = await saveScheduleFile(db, actor, FIRST_KEY, file, NOW);

      expect(saved).toEqual({ ok: true, value: { added: 0, changed: 1 } });
      expect(await idOf(db, "unggah_apel")).toBe(id);
      expect(await versionsOf(db, id)).toMatchObject([
        { shownUntil: YESTERDAY, startTime: "05:30:00", audience: "women" },
        {
          shownFrom: TODAY,
          startTime: "06:00:00",
          audience: "women",
          organiser: "coach",
        },
      ]);
      expect(await daysOffOf(db, id)).toEqual(["2026-10-01", "2026-10-20"]);
      expect((await storedActivity(db, id))?.changedBy).toBe(actor.id);
    });
  });

  it("gives an activity made by form its code without a new version when nothing else changes", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id, {
        versions: [{ name: "Apel Unggah Uji" }],
        daysOff: ["2026-10-20"],
      });

      const saved = await saveScheduleFile(
        db,
        actor,
        FIRST_KEY,
        fileOf(APEL),
        NOW,
      );

      expect(saved).toEqual({ ok: true, value: { added: 0, changed: 1 } });
      expect(await idOf(db, "unggah_apel")).toBe(id);
      expect(await versionsOf(db, id)).toHaveLength(1);
    });
  });

  it("leaves an activity that is not in the file, a one-off with the same name, and one removed in Medali as they are", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      await saveScheduleFile(db, actor, FIRST_KEY, fileOf(APEL, SENAM), NOW);
      const senam = await idOf(db, "unggah_senam");
      await db
        .update(dormActivities)
        .set({ deletedAt: NOW, deletedBy: actor.id, removedFrom: TODAY })
        .where(eq(dormActivities.id, senam));
      const oneOff = await addTestActivity(db, actor.id, {
        versions: [
          {
            name: "Ibadah Unggah Uji",
            pattern: "once",
            startsOn: TODAY,
            endsOn: TODAY,
          },
        ],
      });
      const worship =
        "unggah_ibadah,Ibadah Unggah Uji,Ibadah,,18:00,18:30,,,2026-08-01,,";

      const saved = await saveScheduleFile(
        db,
        actor,
        SECOND_KEY,
        fileOf(SENAM.replace("16:00", "15:00"), worship),
        NOW,
      );

      expect(saved).toEqual({ ok: true, value: { added: 1, changed: 0 } });
      expect(await versionsOf(db, senam)).toHaveLength(1);
      expect((await storedActivity(db, oneOff))?.bamCode).toBeNull();
      expect(await versionsOf(db, await idOf(db, "unggah_apel"))).toHaveLength(
        1,
      );
    });
  });

  it("keeps nothing of a file when one of its activities cannot be kept", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      // A one-off never has a code, so the save does not expect this one.
      const oneOff = await addTestActivity(db, actor.id, {
        versions: [{ pattern: "once", startsOn: TODAY, endsOn: TODAY }],
      });
      await db
        .update(dormActivities)
        .set({ bamCode: "unggah_senam" })
        .where(eq(dormActivities.id, oneOff));

      await expect(
        saveScheduleFile(db, actor, FIRST_KEY, fileOf(APEL, SENAM), NOW),
      ).rejects.toThrow();

      expect(await namesOn(db, TODAY)).toEqual([]);
      const kept = await db
        .select()
        .from(dormScheduleUploads)
        .where(eq(dormScheduleUploads.id, FIRST_KEY));
      expect(kept).toEqual([]);
    });
  });

  it("answers a second press as the first, and refuses the key for another file or account", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const other = await manager(db, "bam_bphk");
      const file = fileOf(APEL);
      const first = await saveScheduleFile(db, actor, FIRST_KEY, file, NOW);

      expect(await saveScheduleFile(db, actor, FIRST_KEY, file, NOW)).toEqual(
        first,
      );
      expect(
        await saveScheduleFile(db, actor, FIRST_KEY, fileOf(SENAM), NOW),
      ).toEqual(SCHEDULE_ALREADY_SENT);
      expect(await saveScheduleFile(db, other, FIRST_KEY, file, NOW)).toEqual(
        SCHEDULE_ALREADY_SENT,
      );
      expect(await saveScheduleFile(db, actor, "bukan", file, NOW)).toEqual(
        SCHEDULE_ALREADY_SENT,
      );
      const kept = await db
        .select()
        .from(dormScheduleUploads)
        .where(eq(dormScheduleUploads.id, FIRST_KEY));
      expect(kept).toHaveLength(1);
    });
  });

  it.each([
    "head_of_unit",
    "bam_compliance",
    "bam_kordum",
    "student",
  ] as RoleId[])("refuses %s to see or save what a file does", async (role) => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db, role);
      const file = fileOf(APEL);

      expect(await previewScheduleFile(db, actor, file, TODAY)).toEqual(
        ACTIVITIES_NOT_ALLOWED,
      );
      expect(await saveScheduleFile(db, actor, FIRST_KEY, file, NOW)).toEqual(
        ACTIVITIES_NOT_ALLOWED,
      );
      expect(await namesOn(db, TODAY)).toEqual([]);
    });
  });
});
