import { describe, expect, it } from "vitest";
import { addTestAccount } from "@/auth/test-records";
import type { Database } from "@/db/connect";
import { accounts, notificationSends } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readPhonesOf, setKind, turnOnPhone } from "./phones";
import type { PushMessage, SendResult } from "./push-sender";
import { clearOldSends, type ScheduledKind, sendDue } from "./send-due";

const inTestDatabase = withTestDatabase();
const EVENING = new Date("2026-10-12T21:00:30+07:00");
const TURNED_ON = new Date("2026-10-01T12:00:00Z");

/** Says a line to everyone but those named. */
function kindFor(silent: readonly string[] = []): ScheduledKind {
  return {
    kind: "tomorrow_activities",
    sendTime: { at: "21:00", lastsHours: 8 },
    async messagesFor(_db, receivers, day) {
      const spoken = receivers.filter((one) => !silent.includes(one.accountId));
      return new Map(
        spoken.map((one) => [
          one.accountId,
          { title: day, body: one.accountId, path: "/buka/kegiatan" },
        ]),
      );
    },
  };
}

interface Sent {
  endpoint: string;
  message: PushMessage;
  keepSeconds: number;
}

/** Stands in for the services; `results` are its answers per phone, in turn. */
function tools(now: Date, results: Record<string, SendResult[]> = {}) {
  const sent: Sent[] = [];
  const waits: number[] = [];
  return {
    sent,
    waits,
    now: () => now,
    wait: async (milliseconds: number) => {
      waits.push(milliseconds);
    },
    send: async (
      phone: { endpoint: string },
      message: PushMessage,
      keepSeconds: number,
    ) => {
      sent.push({ endpoint: phone.endpoint, message, keepSeconds });
      return results[phone.endpoint]?.shift() ?? ("sent" as const);
    },
  };
}

async function addPhoneOwner(
  db: Database,
  name: string,
  phones: string[] = [name],
): Promise<string> {
  const id = await addTestAccount(db, { email: `${name}@kampus.example` });
  for (const phone of phones) {
    await turnOnPhone(
      db,
      id,
      { endpoint: phone, p256dh: "kunci-uji", auth: "rahasia-uji" },
      { token: phone, oldToken: undefined },
      TURNED_ON,
    );
  }
  return id;
}

describe("sendDue", () => {
  it("sends each person theirs, to all their phones, and only once", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addPhoneOwner(db, "budi", ["budi-1", "budi-2"]);
      const siti = await addPhoneOwner(db, "siti");
      const first = tools(EVENING);

      await sendDue(db, [kindFor()], first);

      const got = first.sent.map(({ endpoint, message }) => [
        endpoint,
        message.body,
      ]);
      expect(got.sort()).toEqual([
        ["budi-1", budi],
        ["budi-2", budi],
        ["siti", siti],
      ]);
      expect(first.sent[0]?.message.title).toBe("2026-10-12");
      // Until 05:00, half a minute less than 8 hours.
      expect(first.sent[0]?.keepSeconds).toBe(8 * 60 * 60 - 30);

      const later = tools(new Date("2026-10-13T00:30:00+07:00"));
      await sendDue(db, [kindFor()], later);
      expect(later.sent).toEqual([]);

      const nextDay = tools(new Date("2026-10-13T21:00:00+07:00"));
      await sendDue(db, [kindFor()], nextDay);
      expect(nextDay.sent).toHaveLength(3);
    });
  });

  it("sends to more people than one read gives", async () => {
    await inTestDatabase(async (db) => {
      for (let place = 0; place < 60; place++) {
        await addPhoneOwner(db, `orang-${place}`);
      }
      const all = tools(EVENING);
      await sendDue(db, [kindFor()], all);
      expect(new Set(all.sent.map((each) => each.endpoint)).size).toBe(60);
      expect(all.sent).toHaveLength(60);
    });
  });

  it("does not send to one another copy of the app noted first", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addPhoneOwner(db, "budi");
      const kind: ScheduledKind = {
        ...kindFor(),
        async messagesFor(...given) {
          // The other copy gets there while this one reads.
          await db.insert(notificationSends).values({
            kind: "tomorrow_activities",
            day: "2026-10-12",
            accountId: budi,
          });
          return kindFor().messagesFor(...given);
        },
      };
      const second = tools(EVENING);
      await sendDue(db, [kind], second);
      expect(second.sent).toEqual([]);
    });
  });

  it("sends nothing outside the hours, to a kind turned off, or to a removed account", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addPhoneOwner(db, "budi");
      const early = tools(new Date("2026-10-12T20:59:00+07:00"));
      await sendDue(db, [kindFor()], early);
      expect(early.sent).toEqual([]);

      await setKind(db, budi, "tomorrow_activities", false);
      const off = tools(EVENING);
      await sendDue(db, [kindFor()], off);
      expect(off.sent).toEqual([]);

      await setKind(db, budi, "tomorrow_activities", true);
      await db.update(accounts).set({ deletedAt: TURNED_ON });
      const removed = tools(EVENING);
      await sendDue(db, [kindFor()], removed);
      expect(removed.sent).toEqual([]);
    });
  });

  it("asks only once about someone who has nothing to be told", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addPhoneOwner(db, "budi");
      const quiet = tools(EVENING);
      await sendDue(db, [kindFor([budi])], quiet);
      expect(quiet.sent).toEqual([]);
      expect(await db.select().from(notificationSends)).toHaveLength(1);
    });
  });

  it("asks a busy service again, and forgets a phone that is gone", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addPhoneOwner(db, "budi", ["sibuk", "hilang"]);
      const busy = tools(EVENING, {
        sibuk: ["busy", "busy", "sent"],
        hilang: ["gone"],
      });
      await sendDue(db, [kindFor()], busy);
      const tries = busy.sent.filter((each) => each.endpoint === "sibuk");
      expect(tries).toHaveLength(3);
      expect(busy.waits).toEqual([5_000, 30_000]);
      const left = await readPhonesOf(db, [budi]);
      expect(left.map((phone) => phone.endpoint)).toEqual(["sibuk"]);
    });
  });

  it("stops while no service answers, and sends later the same evening", async () => {
    await inTestDatabase(async (db) => {
      for (let place = 0; place < 60; place++) {
        await addPhoneOwner(db, `orang-${place}`);
      }
      const down = tools(EVENING);
      await sendDue(db, [kindFor()], {
        ...down,
        send: async (...given) => {
          await down.send(...given);
          return "busy";
        },
      });
      // One batch of 50, tried three times.
      expect(down.sent).toHaveLength(150);
      expect(await db.select().from(notificationSends)).toEqual([]);

      const back = tools(new Date("2026-10-12T21:20:00+07:00"));
      await sendDue(db, [kindFor()], back);
      expect(back.sent).toHaveLength(60);
    });
  });

  it("tries again only who was missed, while the others go on", async () => {
    await inTestDatabase(async (db) => {
      await addPhoneOwner(db, "sibuk");
      await addPhoneOwner(db, "budi", ["budi-1", "budi-2"]);
      const first = tools(EVENING, {
        sibuk: ["busy", "busy", "busy"],
        "budi-2": ["busy", "busy", "busy"],
      });
      await sendDue(db, [kindFor()], first);
      const next = tools(new Date("2026-10-12T21:02:00+07:00"));
      await sendDue(db, [kindFor()], next);
      expect(next.sent.map((each) => each.endpoint)).toEqual(["sibuk"]);
    });
  });

  it("clears what was noted more than 30 days ago", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addPhoneOwner(db, "budi");
      const noted = (day: string) => ({
        kind: "tomorrow_activities" as const,
        day,
        accountId: budi,
      });
      await db
        .insert(notificationSends)
        .values([noted("2026-09-11"), noted("2026-09-12")]);
      await clearOldSends(db, EVENING);
      const kept = await db.select().from(notificationSends);
      expect(kept.map((row) => row.day)).toEqual(["2026-09-12"]);
    });
  });
});
