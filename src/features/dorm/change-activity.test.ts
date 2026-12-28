import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "@/db/connect";
import { dormAttendanceCounts, dormFloorAttendances } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { listOneOffs, listRoutines } from "./activity-lists";
import {
  ACTIVITIES_NOT_ALLOWED,
  ACTIVITY_CHANGED_BY_OTHER,
  ACTIVITY_NOT_FOUND,
  COUNTED_BY_BAM,
  FILLED_BY_COMMANDERS,
  KIND_KEPT,
  ONE_OFF_BEFORE_TODAY,
  ONE_OFF_IS_PAST,
} from "./activity-messages";
import { changeActivity } from "./change-activity";
import { readDailyActivities } from "./daily-activities";
import {
  addTestActivity,
  daysOffOf,
  SENT_ONE_OFF,
  SENT_ROUTINE,
  storedActivity,
  versionsOf,
} from "./test-activities";
import { addTestActor, type TestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

const TODAY = "2026-10-14";
const YESTERDAY = "2026-10-13";
const ONCE_TODAY = {
  pattern: "once",
  startsOn: TODAY,
  endsOn: TODAY,
} as const;
const ONCE_TOMORROW = {
  pattern: "once",
  startsOn: "2026-10-15",
  endsOn: "2026-10-15",
} as const;

async function manager(db: Database): Promise<TestActor> {
  return addTestActor(db, "Pengelola Ubah", ["dorm_manager"]);
}

/** The version the form of the activity opens with. */
async function versionOf(db: Database, id: string): Promise<string> {
  const routines = await listRoutines(db);
  const oneOffs = (await listOneOffs(db, 1)).activities;
  const row = [...routines, ...oneOffs].find((each) => each.id === id);
  if (!row) throw new Error("The activity is not listed.");
  return row.version;
}

function startTimes(rows: { startTime: string }[]): string[] {
  return rows.map((row) => row.startTime);
}

/** What Jadwal harian shows of a day, without how the rows are kept. */
async function shownOn(db: Database, day: string) {
  const rows = await readDailyActivities(db, day);
  return rows.map(
    ({ version, shownFrom, shownUntil, removedFrom, ...shown }) => shown,
  );
}

describe("changeActivity of a repeating activity", () => {
  it("shows the change from today on, and leaves the days before today as they showed", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id);
      const lastWeek = await shownOn(db, "2026-10-07");
      const yesterday = await shownOn(db, YESTERDAY);

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        {
          ...SENT_ROUTINE,
          name: "Apel pagi baru",
          startTime: "06:00",
          endTime: "06:30",
        },
        TODAY,
      );

      expect(changed.ok).toBe(true);
      expect(await shownOn(db, "2026-10-07")).toEqual(lastWeek);
      expect(await shownOn(db, YESTERDAY)).toEqual(yesterday);
      expect(yesterday.map((row) => [row.name, row.startTime])).toEqual([
        ["Apel pagi uji", "05:30"],
      ]);
      const today = await readDailyActivities(db, TODAY);
      expect(today.map((row) => [row.name, row.startTime])).toEqual([
        ["Apel pagi baru", "06:00"],
      ]);
      expect(startTimes(await readDailyActivities(db, "2026-11-01"))).toEqual([
        "06:00",
      ]);
    });
  });

  it("keeps other hours from today on, and leaves the days before today without them", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id);

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        {
          ...SENT_ROUTINE,
          otherWeekdays: ["0:0", "0:6"],
          otherStartTimes: ["07:30"],
          otherEndTimes: ["08:30"],
        },
        TODAY,
      );

      expect(changed.ok).toBe(true);
      const versions = await versionsOf(db, id);
      expect(
        versions.map((version) => [version.shownUntil, version.otherHours]),
      ).toEqual([
        [YESTERDAY, []],
        [null, [{ weekdays: [0, 6], startTime: "07:30", endTime: "08:30" }]],
      ]);
    });
  });

  it("lets BAM - BPHK change an activity Pengelola Asrama made, its days off among it, from today on", async () => {
    await inTestDatabase(async (db) => {
      const owner = await manager(db);
      const id = await addTestActivity(db, owner.id);
      const yesterday = await shownOn(db, YESTERDAY);
      const bphk = await addTestActor(db, "BPHK Ubah", ["bam_bphk"]);

      const changed = await changeActivity(
        db,
        bphk,
        id,
        await versionOf(db, id),
        { ...SENT_ROUTINE, startTime: "06:00", daysOff: ["2026-10-21"] },
        TODAY,
      );

      expect(changed.ok).toBe(true);
      const nameAndTime = (rows: { name: string; startTime: string }[]) =>
        rows.map((row) => [row.name, row.startTime]);
      expect(nameAndTime(await shownOn(db, YESTERDAY))).toEqual(
        nameAndTime(yesterday),
      );
      expect(startTimes(await readDailyActivities(db, TODAY))).toEqual([
        "06:00",
      ]);
      expect(await daysOffOf(db, id)).toEqual(["2026-10-21"]);
    });
  });

  it("ends the version it had yesterday and keeps the new one from today, as one activity", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id);

      await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        SENT_ROUTINE,
        TODAY,
      );

      const versions = await versionsOf(db, id);
      expect(versions.map((v) => [v.shownFrom, v.shownUntil])).toEqual([
        [null, YESTERDAY],
        [TODAY, null],
      ]);
      expect(await listRoutines(db)).toHaveLength(1);
      expect((await storedActivity(db, id))?.changedBy).toBe(actor.id);
    });
  });

  it("changes the version of today as it is when changed twice in one day", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id);
      await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        SENT_ROUTINE,
        TODAY,
      );

      await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ROUTINE, location: "Aula uji" },
        TODAY,
      );

      const versions = await versionsOf(db, id);
      expect(versions).toHaveLength(2);
      expect(versions[1]?.location).toBe("Aula uji");
    });
  });

  it("keeps the days off of today and later that the form sends, and only those", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id, {
        daysOff: [TODAY, "2026-10-21"],
      });

      await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ROUTINE, daysOff: ["2026-10-20"] },
        TODAY,
      );

      expect(await daysOffOf(db, id)).toEqual(["2026-10-20"]);
    });
  });

  it("keeps a day off before today that the form no longer sends, so that date still shows no activity", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id, {
        daysOff: ["2026-10-01"],
      });

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ROUTINE, daysOff: [] },
        TODAY,
      );

      expect(changed.ok).toBe(true);
      expect(await daysOffOf(db, id)).toEqual(["2026-10-01"]);
      expect(await readDailyActivities(db, "2026-10-01")).toEqual([]);
    });
  });

  it("can still be saved with many days off gone by, and refuses more than 100 sent", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const past = Array.from({ length: 150 }, (_, place) =>
        daysAfter("2026-01-01", place),
      );
      const coming = Array.from({ length: 100 }, (_, place) =>
        daysAfter(TODAY, place),
      );
      const id = await addTestActivity(db, actor.id, {
        daysOff: [...past, ...coming],
      });
      const opened = await versionOf(db, id);

      const tooMany = await changeActivity(
        db,
        actor,
        id,
        opened,
        { ...SENT_ROUTINE, daysOff: [...coming, "2027-12-31"] },
        TODAY,
      );
      const saved = await changeActivity(
        db,
        actor,
        id,
        opened,
        { ...SENT_ROUTINE, daysOff: coming },
        TODAY,
      );

      expect(tooMany).toEqual({
        ok: false,
        error:
          "Hari tanpa kegiatan yang dikirim sekaligus paling banyak 100 tanggal.",
      });
      expect(saved.ok).toBe(true);
      expect(await daysOffOf(db, id)).toHaveLength(250);
    });
  });

  it("refuses a hand-made request with more days off than one form sends, and keeps the days off as they were", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id, {
        daysOff: ["2026-10-01"],
      });
      const flood = Array.from({ length: 40_000 }, (_, place) =>
        daysAfter("1900-01-01", place),
      );

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ROUTINE, daysOff: flood },
        TODAY,
      );

      expect(changed).toEqual({
        ok: false,
        error:
          "Hari tanpa kegiatan yang dikirim sekaligus paling banyak 100 tanggal.",
      });
      expect(await daysOffOf(db, id)).toEqual(["2026-10-01"]);
    });
  });

  it("refuses to make it a one-off activity", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id);

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ONE_OFF, day: TODAY },
        TODAY,
      );

      expect(changed).toEqual(KIND_KEPT);
    });
  });
});

describe("changeActivity of a one-off activity", () => {
  it("changes it as it is while its day is today or later", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id, {
        versions: [ONCE_TOMORROW],
      });

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ONE_OFF, day: "2026-10-16" },
        TODAY,
      );

      expect(changed.ok).toBe(true);
      const versions = await versionsOf(db, id);
      expect(versions.map((v) => [v.startsOn, v.shownFrom])).toEqual([
        ["2026-10-16", null],
      ]);
    });
  });

  it("refuses to tick Presensi oleh komandan lantai once BAM has a count of it, a draft too, and keeps the box off", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id, {
        versions: [{ ...ONCE_TODAY }],
      });
      await db.insert(dormAttendanceCounts).values({
        activityId: id,
        day: TODAY,
        savedBy: actor.id,
        savedAt: new Date(),
      });

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ONE_OFF, day: TODAY, byFloorCommanders: true },
        TODAY,
      );

      expect(changed).toEqual(COUNTED_BY_BAM);
      const [version] = await versionsOf(db, id);
      expect(version?.byFloorCommanders).toBe(false);
    });
  });

  it("refuses to untick Presensi oleh komandan lantai once a floor was filled, and keeps the box on", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id, {
        versions: [{ ...ONCE_TODAY, byFloorCommanders: true }],
      });
      const [count] = await db
        .insert(dormAttendanceCounts)
        .values({
          activityId: id,
          day: TODAY,
          savedBy: actor.id,
          savedAt: new Date(),
          announcedBy: actor.id,
          announcedAt: new Date(),
        })
        .returning({ id: dormAttendanceCounts.id });
      await db.insert(dormFloorAttendances).values({
        countId: count?.id ?? "",
        dorm: "dana_rakca",
        floor: 3,
        savedBy: actor.id,
        savedAt: new Date(),
      });

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ONE_OFF, day: TODAY, byFloorCommanders: false },
        TODAY,
      );

      expect(changed).toEqual(FILLED_BY_COMMANDERS);
      const [version] = await versionsOf(db, id);
      expect(version?.byFloorCommanders).toBe(true);
    });
  });

  it("lets the box be ticked and unticked while nobody has counted", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id, {
        versions: [{ ...ONCE_TODAY }],
      });

      const ticked = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ONE_OFF, day: TODAY, byFloorCommanders: true },
        TODAY,
      );
      const unticked = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ONE_OFF, day: TODAY, byFloorCommanders: false },
        TODAY,
      );

      expect(ticked.ok).toBe(true);
      expect(unticked.ok).toBe(true);
    });
  });

  it("refuses to change one whose day has gone by, or to move one to a day gone by", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const past = { ...ONCE_TOMORROW, startsOn: YESTERDAY, endsOn: YESTERDAY };
      const pastId = await addTestActivity(db, actor.id, { versions: [past] });
      const comingId = await addTestActivity(db, actor.id, {
        versions: [ONCE_TOMORROW],
      });

      const onPast = await changeActivity(
        db,
        actor,
        pastId,
        await versionOf(db, pastId),
        { ...SENT_ONE_OFF, day: "2026-10-20" },
        TODAY,
      );
      const toPast = await changeActivity(
        db,
        actor,
        comingId,
        await versionOf(db, comingId),
        { ...SENT_ONE_OFF, day: YESTERDAY },
        TODAY,
      );

      expect(onPast).toEqual(ONE_OFF_IS_PAST);
      expect(toPast).toEqual(ONE_OFF_BEFORE_TODAY);
      expect((await versionsOf(db, pastId))[0]?.startsOn).toBe(YESTERDAY);
    });
  });
});

describe("changeActivity refuses", () => {
  it("a form opened before someone else's change, whatever else is wrong in it, and overwrites nothing", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id);
      const opened = await versionOf(db, id);
      await changeActivity(db, actor, id, opened, SENT_ROUTINE, TODAY);

      const late = await changeActivity(
        db,
        actor,
        id,
        opened,
        { ...SENT_ROUTINE, name: "Ab", location: "Tempat telat" },
        TODAY,
      );

      expect(late).toEqual(ACTIVITY_CHANGED_BY_OTHER);
      expect(late).toEqual({
        ok: false,
        error: "Kegiatan sudah diubah orang lain. Muat ulang.",
      });
      const versions = await versionsOf(db, id);
      expect(versions.map((v) => v.location)).not.toContain("Tempat telat");
    });
  });

  it.each(["", "kemarin", "2026-10-13"])(
    "a version %j this app did not make",
    async (version) => {
      await inTestDatabase(async (db) => {
        const actor = await manager(db);
        const id = await addTestActivity(db, actor.id);

        expect(
          await changeActivity(db, actor, id, version, SENT_ROUTINE, TODAY),
        ).toEqual(ACTIVITY_CHANGED_BY_OTHER);
      });
    },
  );

  it("an activity that is not there", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const missing = "00000000-0000-4000-8000-00000000ffff";

      expect(
        await changeActivity(db, actor, missing, "", SENT_ROUTINE, TODAY),
      ).toEqual(ACTIVITY_NOT_FOUND);
      expect(
        await changeActivity(db, actor, "satu", "", SENT_ROUTINE, TODAY),
      ).toEqual(ACTIVITY_NOT_FOUND);
    });
  });

  it.each(["bam_household", "bam_compliance", "director", "student"] as const)(
    "a hand-made change by %s, who may not change the activities",
    async (role) => {
      await inTestDatabase(async (db) => {
        const owner = await manager(db);
        const id = await addTestActivity(db, owner.id);
        const actor = await addTestActor(db, "Bukan Pengelola", [role]);

        const changed = await changeActivity(
          db,
          actor,
          id,
          await versionOf(db, id),
          { ...SENT_ROUTINE, location: "Tempat liar" },
          TODAY,
        );

        expect(changed).toEqual(ACTIVITIES_NOT_ALLOWED);
        expect(await versionsOf(db, id)).toHaveLength(1);
      });
    },
  );
});

/** A count of the activity on a day, announced, with a floor saved when asked. */
async function addCount(
  db: Database,
  actor: TestActor,
  activityId: string,
  day: string,
  withFloor = false,
): Promise<void> {
  const [count] = await db
    .insert(dormAttendanceCounts)
    .values({
      activityId,
      day,
      savedBy: actor.id,
      savedAt: new Date(),
      announcedBy: actor.id,
      announcedAt: new Date(),
    })
    .returning({ id: dormAttendanceCounts.id });
  if (!count) throw new Error("The count was not added.");
  if (!withFloor) return;
  await db.insert(dormFloorAttendances).values({
    countId: count.id,
    dorm: "dana_rakca",
    floor: 3,
    savedBy: actor.id,
    savedAt: new Date(),
  });
}

describe("changeActivity and Presensi oleh komandan lantai of a repeating activity", () => {
  it("ticks the box from today on, while the days before keep BAM's counting", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id);
      await addCount(db, actor, id, YESTERDAY);

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ROUTINE, byFloorCommanders: true },
        TODAY,
      );

      expect(changed.ok).toBe(true);
      const [before, after] = await versionsOf(db, id);
      expect(before).toMatchObject({
        shownUntil: YESTERDAY,
        byFloorCommanders: false,
      });
      expect(after).toMatchObject({
        shownFrom: TODAY,
        byFloorCommanders: true,
      });
      const [yesterday] = await readDailyActivities(db, YESTERDAY);
      const [today] = await readDailyActivities(db, TODAY);
      expect(yesterday?.byFloorCommanders).toBe(false);
      expect(today?.byFloorCommanders).toBe(true);
    });
  });

  it("refuses to tick the box once BAM counted it today", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const id = await addTestActivity(db, actor.id);
      await addCount(db, actor, id, TODAY);

      const changed = await changeActivity(
        db,
        actor,
        id,
        await versionOf(db, id),
        { ...SENT_ROUTINE, byFloorCommanders: true },
        TODAY,
      );

      expect(changed).toEqual(COUNTED_BY_BAM);
      expect(await versionsOf(db, id)).toHaveLength(1);
    });
  });

  it("unticks the box when only a floor of a day before was filled, and refuses it once one was filled today", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      const box = { versions: [{ byFloorCommanders: true }] };
      const earlier = await addTestActivity(db, actor.id, box);
      const filledToday = await addTestActivity(db, actor.id, box);
      await addCount(db, actor, earlier, YESTERDAY, true);
      await addCount(db, actor, filledToday, TODAY, true);
      const untick = async (id: string) =>
        changeActivity(
          db,
          actor,
          id,
          await versionOf(db, id),
          { ...SENT_ROUTINE, byFloorCommanders: false },
          TODAY,
        );

      expect((await untick(earlier)).ok).toBe(true);
      expect(await untick(filledToday)).toEqual(FILLED_BY_COMMANDERS);
      const [yesterday] = (await readDailyActivities(db, YESTERDAY)).filter(
        (row) => row.id === earlier,
      );
      expect(yesterday?.byFloorCommanders).toBe(true);
    });
  });
});
