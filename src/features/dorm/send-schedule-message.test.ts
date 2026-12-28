import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { ACTIVITIES_NOT_ALLOWED } from "./activity-messages";
import { readActivityOn, readDailyActivities } from "./daily-activities";
import { MESSAGE_DAY_PAST } from "./schedule-message-plan";
import { readScheduleMessageContext } from "./schedule-message-store";
import {
  cancelScheduleMessage,
  MESSAGE_HAS_FAULTS,
  sendScheduleMessage,
} from "./send-schedule-message";
import { addTestActivity } from "./test-activities";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 14 October 2026, a Wednesday.
const NOW = new Date("2026-10-14T03:00:00Z");
const DAY = "2026-10-15";
const NEXT = "2026-10-16";

const MESSAGE = `Kamis, 15 Oktober 2026
*APEL PAGI UJI*
⏰ : 05.45 WIB (Batas Keterlambatan)
📍: Aula uji
*LITERASI UJI (Dana Rakca)*
⏰ : 17.30 WIB`;

async function sender(db: Database, role: RoleId = "dorm_manager") {
  return addTestActor(db, "Pengirim Jarkom Uji", [role]);
}

async function scheduleOn(db: Database, day: string) {
  const rows = await readDailyActivities(db, day);
  const lines: string[] = [];
  for (const { id, name } of rows) {
    if (!/uji/i.test(name)) continue;
    const held = await readActivityOn(db, id, day);
    lines.push(`${held?.startTime} ${name}`);
  }
  return lines;
}

describe("sendScheduleMessage", () => {
  it.each(["dorm_manager", "bam_bphk", "bam_kabid_sisfo"] as RoleId[])(
    "lets %s change the date of the message and no other",
    async (role) => {
      await inTestDatabase(async (db) => {
        const actor = await sender(db, role);
        await addTestActivity(db, actor.id, {});

        const sent = await sendScheduleMessage(db, actor, MESSAGE, [], NOW);

        expect(sent.ok).toBe(true);
        expect(await scheduleOn(db, DAY)).toEqual([
          "05:45 Apel pagi uji",
          "17:30 Literasi Uji",
        ]);
        expect(await scheduleOn(db, NEXT)).toEqual(["05:30 Apel pagi uji"]);
      });
    },
  );

  it("replaces the message sent before, keeps its added activity, and takes off what is chosen", async () => {
    await inTestDatabase(async (db) => {
      const actor = await sender(db);
      const roll = await addTestActivity(db, actor.id, {});
      await sendScheduleMessage(db, actor, MESSAGE, [], NOW);
      const first = await readScheduleMessageContext(db, "2026-10-14");

      const again = "Kamis, 15 Oktober 2026\n*LITERASI UJI*\n⏰ : 18.00";
      await sendScheduleMessage(db, actor, again, [roll], NOW);

      const second = await readScheduleMessageContext(db, "2026-10-14");
      expect(second.sent).toHaveLength(1);
      expect(second.sent[0]?.addedIds).toEqual(first.sent[0]?.addedIds);
      expect(second.sent[0]?.cancelledIds).toEqual([roll]);
      expect(await scheduleOn(db, DAY)).toEqual(["18:00 Literasi Uji"]);
    });
  });

  it("brings the usual schedule back with Batalkan", async () => {
    await inTestDatabase(async (db) => {
      const actor = await sender(db);
      const roll = await addTestActivity(db, actor.id, {});
      const without = "Kamis, 15 Oktober 2026\n*LITERASI UJI*\n⏰ : 18.00";
      await sendScheduleMessage(db, actor, without, [roll], NOW);

      const cancelled = await cancelScheduleMessage(db, actor, DAY, NOW);

      expect(cancelled.ok).toBe(true);
      expect(await scheduleOn(db, DAY)).toEqual(["05:30 Apel pagi uji"]);
    });
  });

  it("refuses another role, a date gone by and a part it cannot read", async () => {
    await inTestDatabase(async (db) => {
      const actor = await sender(db);
      const other = await sender(db, "bam_spiritual");
      await addTestActivity(db, actor.id, {});
      const past = "Selasa, 13 Oktober 2026\n*SENAM UJI*\n⏰ : 05.00";

      expect(await sendScheduleMessage(db, other, MESSAGE, [], NOW)).toEqual(
        ACTIVITIES_NOT_ALLOWED,
      );
      expect(await cancelScheduleMessage(db, other, DAY, NOW)).toEqual(
        ACTIVITIES_NOT_ALLOWED,
      );
      expect(await sendScheduleMessage(db, actor, past, [], NOW)).toEqual({
        ok: false,
        error: MESSAGE_DAY_PAST,
      });
      expect(
        await sendScheduleMessage(db, actor, `${MESSAGE}\nhalo`, [], NOW),
      ).toEqual(MESSAGE_HAS_FAULTS);
      expect(await scheduleOn(db, DAY)).toEqual(["05:30 Apel pagi uji"]);
    });
  });
});
