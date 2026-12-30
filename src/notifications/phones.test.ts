import { describe, expect, it } from "vitest";
import { addTestAccount } from "@/auth/test-records";
import { withTestDatabase } from "@/db/test-database";
import {
  findOwnPhone,
  PHONES_MAX,
  readKindsOff,
  readPhonesOf,
  setKind,
  turnOffPhone,
  turnOffPhoneOfOthers,
  turnOnPhone,
} from "./phones";

const inTestDatabase = withTestDatabase();
const NOW = new Date("2026-10-12T12:00:00Z");

function phone(name: string) {
  return {
    endpoint: `https://web.push.apple.com/${name}`,
    p256dh: "kunci-uji",
    auth: "rahasia-uji",
  };
}

const first = (token: string) => ({ token, oldToken: undefined });

describe("the phones with notifications on", () => {
  it("are found by their token, for their own account only", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addTestAccount(db, { email: "budi@kampus.example" });
      const siti = await addTestAccount(db, { email: "siti@kampus.example" });
      await turnOnPhone(db, budi, phone("a"), first("token-a"), NOW);

      expect(await findOwnPhone(db, budi, "token-a")).toMatchObject(phone("a"));
      expect(await findOwnPhone(db, siti, "token-a")).toBeNull();
      expect(await findOwnPhone(db, budi, "token-b")).toBeNull();
      expect(await findOwnPhone(db, budi, undefined)).toBeNull();
    });
  });

  it("belong to the last account that turned them on", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addTestAccount(db, { email: "budi@kampus.example" });
      const siti = await addTestAccount(db, { email: "siti@kampus.example" });
      await turnOnPhone(db, budi, phone("a"), first("token-a"), NOW);
      await turnOnPhone(db, siti, phone("a"), first("token-b"), NOW);
      expect(await readPhonesOf(db, [budi])).toEqual([]);

      const again = { token: "token-c", oldToken: "token-b" };
      await turnOnPhone(db, budi, phone("new"), again, NOW);
      expect(await readPhonesOf(db, [siti])).toEqual([]);
      expect(await readPhonesOf(db, [budi])).toHaveLength(1);
    });
  });

  it("are five at most for one account: the oldest is dropped", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addTestAccount(db, { email: "budi@kampus.example" });
      for (let place = 0; place <= PHONES_MAX; place++) {
        const at = new Date(NOW.getTime() + place * 1000);
        const name = `hp-${place}`;
        await turnOnPhone(db, budi, phone(name), first(name), at);
      }
      expect(await readPhonesOf(db, [budi])).toHaveLength(PHONES_MAX);
      expect(await findOwnPhone(db, budi, "hp-0")).toBeNull();
      expect(await findOwnPhone(db, budi, "hp-1")).not.toBeNull();
    });
  });

  it("stop with their token, and when another account signs in on them", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addTestAccount(db, { email: "budi@kampus.example" });
      const siti = await addTestAccount(db, { email: "siti@kampus.example" });
      await turnOnPhone(db, budi, phone("a"), first("token-a"), NOW);
      await turnOnPhone(db, budi, phone("b"), first("token-b"), NOW);

      await turnOffPhoneOfOthers(db, "token-a", budi);
      expect(await readPhonesOf(db, [budi])).toHaveLength(2);
      await turnOffPhoneOfOthers(db, "token-a", siti);
      expect(await findOwnPhone(db, budi, "token-a")).toBeNull();
      await turnOffPhone(db, "token-b");
      expect(await readPhonesOf(db, [budi])).toEqual([]);
    });
  });

  it("keep the kinds a person turned off", async () => {
    await inTestDatabase(async (db) => {
      const budi = await addTestAccount(db, { email: "budi@kampus.example" });
      const siti = await addTestAccount(db, { email: "siti@kampus.example" });
      expect(await readKindsOff(db, budi)).toEqual([]);
      await setKind(db, budi, "tomorrow_activities", false);
      await setKind(db, budi, "tomorrow_activities", false);
      expect(await readKindsOff(db, budi)).toEqual(["tomorrow_activities"]);
      expect(await readKindsOff(db, siti)).toEqual([]);
      await setKind(db, budi, "tomorrow_activities", true);
      expect(await readKindsOff(db, budi)).toEqual([]);
    });
  });
});
